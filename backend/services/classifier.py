"""
NagarSetu — Multi-Model Local Classifier
==========================================
4-model cascade replacing the Gemma-only pipeline.

Level 1: garbage_road_classifier.pth
  Softmax 3-class: garbage_issue | Other_road_issue | Road_issue

Level 2 (conditioned on L1):
  garbage_issue    → garbage_issue.pth     (EfficientNet-B0, binary softmax)
  Other_road_issue → other_road_issue.pth  (ResNet-like, 4-class softmax)
  Road_issue       → road_issue.pth        (ResNet-like, 3-class sigmoid multi-label)

If L1 confidence < 0.85 → return None so Gemma takes over.
If L1 confidence >= 0.85 → run L2, return full classification, skip Gemma.
"""

import io
import time
from pathlib import Path
from typing import Optional
from core.logger import get_logger

logger = get_logger("nagarsetu.classifier")

# ─── Paths ────────────────────────────────────────────────────────────────────
MODELS_DIR = Path(__file__).parent.parent.parent / "models"

L1_WEIGHTS    = MODELS_DIR / "garbage_road_classifier.pth"
L2_ROAD       = MODELS_DIR / "road_issue.pth"
L2_OTHER      = MODELS_DIR / "other_road_issue.pth"
L2_GARBAGE    = MODELS_DIR / "garbage_issue.pth"

# ─── Class lists ──────────────────────────────────────────────────────────────
L1_CLASSES = ["garbage_issue", "Other_road_issue", "Road_issue"]

L2_CLASSES = {
    "garbage_issue":    ["overflow", "pileup"],
    "Other_road_issue": [
        "Broken Road Sign Issues",
        "Damaged Road issues",
        "Illegal Parking Issues",
        "Vandalism Issues",
    ],
    "Road_issue": ["pothole", "alligator_crack", "longitudinal_crack"],
}

# ─── L1 → PS.md level1 ────────────────────────────────────────────────────────
L1_TO_LEVEL1 = {
    "garbage_issue":    "Garbage / Waste",
    "Other_road_issue": "Road Damage",
    "Road_issue":       "Road Damage",   # may be upgraded to "Pothole" by L2
}

# ─── Severity from L2 label ───────────────────────────────────────────────────
SEVERITY_MAP = {
    # Road L2
    "pothole":              "High",
    "alligator_crack":      "Medium",
    "longitudinal_crack":   "Low",
    # Other road L2
    "Broken Road Sign Issues":  "Medium",
    "Damaged Road issues":      "High",
    "Illegal Parking Issues":   "Low",
    "Vandalism Issues":         "Low",
    # Garbage L2
    "overflow": "Medium",
    "pileup":   "High",
    # L1 fallbacks (if L2 skipped)
    "garbage_issue":    "Medium",
    "Other_road_issue": "Medium",
    "Road_issue":       "Medium",
}

# ─── Model confidence gate ────────────────────────────────────────────────────
L1_THRESHOLD    = 0.50   # below this → Gemma fallback (lowered from 0.85)
L2_ML_THRESHOLD = 0.50   # Sigmoid threshold for multi-label Road_issue model

# ─── Lazy model cache ─────────────────────────────────────────────────────────
_models: dict = {}   # key → loaded model

# ─── Transforms ───────────────────────────────────────────────────────────────
_transform = None


def _get_transform():
    global _transform
    if _transform is not None:
        return _transform
    import torchvision.transforms as T
    _transform = T.Compose([
        T.Resize(256),
        T.CenterCrop(224),
        T.ToTensor(),
        T.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    return _transform


# ─── Model loading ────────────────────────────────────────────────────────────

def _build_backbone(n_classes: int, arch: str = "resnet18", multi_label: bool = False):
    """Build torchvision backbone — used for non-timm checkpoints."""
    import torch.nn as nn
    import torchvision.models as tv

    if arch == "efficientnet_b0":
        model = tv.efficientnet_b0(weights=None)
        # Default head: Sequential(Dropout(0.2), Linear(1280, n_classes))
        # Matches checkpoints that used model.classifier[1] = Linear(...)
        model.classifier[1] = nn.Linear(model.classifier[1].in_features, n_classes)
    elif arch == "efficientnet_b0_seq":
        # Matches checkpoints that replaced entire classifier:
        #   model.classifier = nn.Sequential(nn.Dropout(0.3), nn.Linear(n, classes))
        model = tv.efficientnet_b0(weights=None)
        in_f = model.classifier[1].in_features
        import torch.nn as nn
        model.classifier = nn.Sequential(nn.Dropout(0.3), nn.Linear(in_f, n_classes))
    elif arch == "resnet18":
        model = tv.resnet18(weights=None)
        model.fc = nn.Linear(model.fc.in_features, n_classes)
    elif arch == "resnet50":
        model = tv.resnet50(weights=None)
        model.fc = nn.Linear(model.fc.in_features, n_classes)
    else:
        raise ValueError(f"Unknown architecture: {arch}")

    return model


def _remap_timm_keys(sd: dict) -> dict:
    """
    Remap timm EfficientNet-B0 state dict keys to torchvision key format.
    timm:  conv_stem → features.0.0; bn1 → features.0.1;
           blocks.i → features.i+1; conv_head → features.8.0;
           bn2 → features.8.1; classifier → classifier.1
    """
    remap = {}
    for k, v in sd.items():
        if k.startswith('conv_stem.'):
            nk = k.replace('conv_stem.', 'features.0.0.')
        elif k.startswith('bn1.'):
            nk = k.replace('bn1.', 'features.0.1.')
        elif k.startswith('blocks.'):
            # blocks.{i}.{rest} → features.{i+1}.{rest}
            rest = k[len('blocks.'):]
            bi = rest.split('.')[0]
            nk = 'features.' + str(int(bi) + 1) + '.' + '.'.join(rest.split('.')[1:])
        elif k.startswith('conv_head.'):
            nk = k.replace('conv_head.', 'features.8.0.')
        elif k.startswith('bn2.'):
            nk = k.replace('bn2.', 'features.8.1.')
        elif k == 'classifier.weight' or k == 'classifier.bias':
            nk = k.replace('classifier.', 'classifier.1.')
        else:
            nk = k
        remap[nk] = v
    return remap

def _load_model(key: str, weights_path: Path, n_classes: int,
                arch: str = "resnet18", multi_label: bool = False):
    """
    Load model weights. Tries two strategies:
      1. torch.load as a full model object (if notebook saved model directly)
      2. torch.load as a state_dict → load into built backbone
    Falls back gracefully and logs error without crashing.
    """
    if key in _models:
        return _models[key]

    if not weights_path.exists():
        logger.warning(f"Model weights not found: {weights_path} — will fall through to Gemma")
        _models[key] = None
        return None

    try:
        import torch
        t0 = time.time()
        obj = torch.load(weights_path, map_location="cpu", weights_only=False)

        # Strategy 1: full model object
        if hasattr(obj, "forward"):
            model = obj
            logger.info(f"Loaded full model object from {weights_path.name} in {(time.time()-t0)*1000:.0f}ms")
        else:
            # Strategy 2: state_dict — build backbone and load
            # Unwrap if nested in common keys
            sd = obj
            if isinstance(sd, dict):
                if "state_dict" in sd:
                    sd = sd["state_dict"]
                elif "model" in sd:
                    sd = sd["model"]

            # Auto-detect format from state_dict keys
            first_key = next(iter(sd))
            is_timm_fmt = first_key.startswith("conv_stem") or first_key.startswith("act1") or first_key.startswith("bn1.")

            if arch == "efficientnet_b0" and is_timm_fmt:
                # timm EfficientNet checkpoint (road_issue.pth)
                try:
                    import timm
                    model = timm.create_model("efficientnet_b0", pretrained=False, num_classes=n_classes)
                    model.load_state_dict(sd, strict=True)
                    logger.info(f"Loaded timm state_dict (n_classes={n_classes}) from {weights_path.name} in {(time.time()-t0)*1000:.0f}ms")
                except (ImportError, RuntimeError) as e:
                    logger.error(f"timm load failed for {weights_path.name}: {e}")
                    _models[key] = None
                    return None
            else:
                # torchvision checkpoint — try Sequential head first (l1, l2_o),
                # then fall back to single Linear head (l2_g)
                loaded_model = None
                # Try sequential head variant first (if efficientnet)
                trial_archs = [arch.replace("efficientnet_b0", "efficientnet_b0_seq"), arch] if arch == "efficientnet_b0" else [arch]
                
                for tv_arch in trial_archs:
                    try:
                        temp_model = _build_backbone(n_classes, tv_arch, multi_label)
                        temp_model.load_state_dict(sd, strict=True)
                        logger.info(f"Loaded state_dict ({tv_arch}, n_classes={n_classes}) from {weights_path.name} in {(time.time()-t0)*1000:.0f}ms")
                        loaded_model = temp_model
                        break
                    except RuntimeError:
                        continue
                
                if loaded_model:
                    model = loaded_model
                else:
                    logger.error(f"Could not load state_dict from {weights_path.name} into any known backbone — falling through to Gemma")
                    _models[key] = None
                    return None


        model.eval()
        _models[key] = model
        return model

    except Exception as e:
        logger.error(f"Failed to load {weights_path.name}: {e}")
        _models[key] = None
        return None


def warm_all_models():
    """Pre-load all models at startup. Call from main.py lifespan."""
    logger.info("Warming CoreML models (all EfficientNet-B0)...")
    _load_model("l1",    L1_WEIGHTS, n_classes=3,  arch="efficientnet_b0")
    _load_model("l2_g",  L2_GARBAGE, n_classes=2,  arch="efficientnet_b0")
    _load_model("l2_o",  L2_OTHER,   n_classes=4,  arch="efficientnet_b0")
    _load_model("l2_r",  L2_ROAD,    n_classes=3,  arch="efficientnet_b0", multi_label=True)
    loaded = sum(1 for v in _models.values() if v is not None)
    logger.info(f"CoreML: {loaded}/{len(_models)} models loaded successfully")


# ─── Inference helpers ────────────────────────────────────────────────────────

def _image_tensor(image_bytes: bytes):
    from PIL import Image
    import torch
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    return _get_transform()(img).unsqueeze(0)


def _softmax_predict(model, tensor) -> tuple[int, float]:
    """Returns (class_index, confidence) for a softmax model."""
    import torch
    with torch.no_grad():
        logits = model(tensor)
        probs = torch.softmax(logits, dim=1)[0]
        top_prob, top_idx = probs.max(0)
    return top_idx.item(), round(top_prob.item(), 4)


def _multilabel_predict(model, tensor, threshold: float = 0.50) -> list[str]:
    """Returns list of active class names above sigmoid threshold."""
    import torch
    with torch.no_grad():
        logits = model(tensor)
        probs = torch.sigmoid(logits)[0]
    return [
        L2_CLASSES["Road_issue"][i]
        for i, p in enumerate(probs.tolist())
        if p >= threshold
    ]


# ─── Public API ───────────────────────────────────────────────────────────────

def predict(image_bytes: bytes) -> dict:
    """
    Run the full 2-level local classifier cascade.

    Returns a dict with at minimum:
      { level1, confidence, classifier_source }

    When local models fire (confidence >= L1_THRESHOLD):
      { level1, level2, base_severity, confidence, classifier_source="local",
        is_monsoon_related=False }

    When L1 confidence < L1_THRESHOLD:
      { level1=None, confidence=<float>, classifier_source="local" }
      → caller should fall through to Gemma
    """
    import torch

    # ── Level 1 ──────────────────────────────────────────────────────────────
    l1_model = _load_model("l1", L1_WEIGHTS, n_classes=3, arch="efficientnet_b0")
    if l1_model is None:
        logger.info("L1 model unavailable — falling through to Gemma")
        return {"level1": None, "confidence": 0.0, "classifier_source": "local"}

    try:
        tensor = _image_tensor(image_bytes)
        l1_idx, l1_conf = _softmax_predict(l1_model, tensor)
        l1_label = L1_CLASSES[l1_idx]
        logger.info(f"L1 prediction: {l1_label} (conf={l1_conf:.3f})")
    except Exception as e:
        logger.error(f"L1 inference failed: {e}")
        return {"level1": None, "confidence": 0.0, "classifier_source": "local"}

    if l1_conf < L1_THRESHOLD:
        logger.info(f"L1 conf {l1_conf:.3f} < {L1_THRESHOLD} → Gemma fallback")
        return {"level1": None, "confidence": l1_conf, "classifier_source": "local"}

    # ── Level 2 ──────────────────────────────────────────────────────────────
    level1 = L1_TO_LEVEL1[l1_label]
    level2 = None
    base_severity = SEVERITY_MAP.get(l1_label, "Medium")

    if l1_label == "garbage_issue":
        l2_model = _load_model("l2_g", L2_GARBAGE, n_classes=2, arch="efficientnet_b0")  # confirmed
        if l2_model:
            try:
                l2_idx, _ = _softmax_predict(l2_model, tensor)
                level2 = L2_CLASSES["garbage_issue"][l2_idx]
                base_severity = SEVERITY_MAP.get(level2, "Medium")
                logger.info(f"L2 (garbage): {level2}")
            except Exception as e:
                logger.warning(f"L2 garbage inference failed: {e}")

    elif l1_label == "Other_road_issue":
        l2_model = _load_model("l2_o", L2_OTHER, n_classes=4, arch="efficientnet_b0")
        if l2_model:
            try:
                l2_idx, _ = _softmax_predict(l2_model, tensor)
                level2 = L2_CLASSES["Other_road_issue"][l2_idx]
                base_severity = SEVERITY_MAP.get(level2, "Medium")
                logger.info(f"L2 (other road): {level2}")
            except Exception as e:
                logger.warning(f"L2 other_road inference failed: {e}")

    elif l1_label == "Road_issue":
        l2_model = _load_model("l2_r", L2_ROAD, n_classes=3, arch="efficientnet_b0", multi_label=True)
        if l2_model:
            try:
                active = _multilabel_predict(l2_model, tensor, L2_ML_THRESHOLD)
                if active:
                    # Priority: pothole > alligator_crack > longitudinal_crack
                    for priority_label in ["pothole", "alligator_crack", "longitudinal_crack"]:
                        if priority_label in active:
                            level2 = priority_label
                            break
                    if level2 == "pothole":
                        level1 = "Pothole"   # override L1 label for PS.md compliance
                    base_severity = SEVERITY_MAP.get(level2, "Medium")
                    logger.info(f"L2 (road multi-label): active={active}, chosen={level2}")
                else:
                    logger.info("L2 road: no labels above threshold — using L1 severity")
            except Exception as e:
                logger.warning(f"L2 road inference failed: {e}")

    logger.info(
        f"Local classifier result: level1={level1}, level2={level2}, "
        f"severity={base_severity}, l1_conf={l1_conf:.3f}"
    )

    return {
        "level1":           level1,
        "level2":           level2,
        "confidence":       l1_conf,
        "base_severity":    base_severity,
        "classifier_source":"local",
        "is_monsoon_related": False,  # local model can't determine; Gemma adds this
        "description":       None,
        "visible_landmarks": [],
        "infrastructure_context": None,
    }
