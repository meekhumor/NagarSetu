import json
import time
from typing import Optional
from google import genai
from google.genai import types
from config import settings
from core.logger import get_logger

logger = get_logger("nagarsetu.ai")

_client = genai.Client(api_key=settings.AI_API_KEY)

LEVEL2_OPTIONS = {
    "Pothole": ["Shallow Pothole", "Deep Pothole", "Edge Crumbling", "Submerged Pothole"],
    "Road Damage": ["Broken Road Sign", "Damaged Surface", "Missing Manhole Cover", "Flooded Road"],
    "Garbage / Waste": ["Overflowing Bin", "Illegal Dumping", "Drain Blockage", "Roadside Littering"],
}

CLASSIFY_PROMPT = """You are a Mumbai civic infrastructure classifier for the BMC (Brihanmumbai Municipal Corporation).

Analyse the image and return ONLY a valid JSON object with no markdown, no explanation, no preamble.

Required fields:
- level1: one of ["Pothole", "Road Damage", "Garbage / Waste"] or null if none apply
- level2: one of the allowed subtypes for the detected level1, or null
- confidence: float 0.0–1.0 (how certain you are)
- base_severity: one of ["Low", "Medium", "High"] or null
- affected_area: estimated area in square metres (integer) or null
- visible_landmarks: short string describing any visible landmarks, or null
- description: professional 1-2 sentence summary of the civic issue suitable for a public dashboard. Reference the user's input if provided: "{user_input}"
- infrastructure_context: short description of surrounding infrastructure, or null
- is_monsoon_related: boolean

Level2 allowed values per level1:
- Pothole: ["Shallow Pothole", "Deep Pothole", "Edge Crumbling", "Submerged Pothole"]
- Road Damage: ["Broken Road Sign", "Damaged Surface", "Missing Manhole Cover", "Flooded Road"]
- Garbage / Waste: ["Overflowing Bin", "Illegal Dumping", "Drain Blockage", "Roadside Littering"]

Rules:
- If is_monsoon_related is true, base_severity floor is Medium
- Return null for uncertain fields — never guess
- Output ONLY the JSON object"""

COMPLAINT_PROMPT = """You are a senior BMC complaint officer drafting a formal civic complaint.

Issue context (JSON):
{context}

Return ONLY a valid JSON object with these fields:
- subject_line: concise formal subject (string)
- complaint_body_english: full formal complaint in English (string, 150–250 words)
- complaint_body_marathi: full formal complaint in Marathi using standard civic register (string)
- department: responsible BMC department (string)
- bmc_category: exact BMC portal dropdown value — one of ["Roads", "SWM", "Drainage"]
- escalation_target: ward officer contact info as string
- suggested_sla: e.g. "48 hours" (string)

Rules:
- Reference the severity score, infrastructure proximity, and BMC 48-hour mandate for Critical issues
- Marathi body must use formal civic register: B.M.C., Ward Officer, standard civic terminology
- Include portal.mcgm.gov.in in English body
- Output ONLY the JSON object"""

RESOLVE_PROMPT = """You are a BMC resolution verification officer.

Original issue: {issue_description}

Analyse the resolution photo and return ONLY a valid JSON object:
- verdict: one of ["resolved", "not_resolved", "uncertain"]
- reason: one sentence explaining your verdict

Rules:
- You MUST commit to one of the three verdicts — never say "I cannot determine"
- Output ONLY the JSON object"""


SEMANTIC_SEVERITY_PROMPT = """You are a Mumbai civic severity analyst. Analyze the user's description of a civic issue and determine if it indicates a high urgency, life-threatening situation, or a major hazard.

Return ONLY a valid JSON object with:
- semantic_score: float 0.0 (normal) to 1.0 (extremely urgent/hazardous)
- reason: short string explaining why (e.g., "mentions accident risk", "life-threatening", "blocking emergency access")

Examples:
"pothole on road" -> {{"semantic_score": 0.0, "reason": "standard report"}}
"HUGE pothole, cars are getting damaged and bikers falling" -> {{"semantic_score": 0.8, "reason": "mentions accidents"}}
"Live wire exposed in water, very dangerous" -> {{"semantic_score": 1.0, "reason": "life-threatening hazard"}}

User description: "{description}"
Output ONLY the JSON object."""


def _parse_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = text.split("```")[1]
        if text.startswith("json"):
            text = text[4:]
    try:
        return json.loads(text.strip())
    except json.JSONDecodeError as exc:
        logger.error(f"JSON parse failed: {exc} | raw: {text[:200]}")
        raise


def classify_image(image_bytes: bytes, user_description: Optional[str] = None) -> dict:
    import PIL.Image
    import io

    logger.info(f"classify_image: input={len(image_bytes)} bytes user_desc={'yes' if user_description else 'no'}")
    img = PIL.Image.open(io.BytesIO(image_bytes))
    
    prompt = CLASSIFY_PROMPT.format(user_input=user_description or "No description provided.")
    
    t0 = time.time()
    response = _client.models.generate_content(
        model=settings.AI_MODEL_ID,
        contents=[prompt, img],
        config=types.GenerateContentConfig(temperature=0),
    )
    elapsed = (time.time() - t0) * 1000
    result = _parse_json(response.text)
    logger.info(f"classify_image: done in {elapsed:.0f}ms level1={result.get('level1')} confidence={result.get('confidence')}")
    return result


def draft_complaint(issue_context: dict) -> dict:
    logger.info(f"draft_complaint: ward={issue_context.get('ward')} tier={issue_context.get('priority_tier')}")
    prompt = COMPLAINT_PROMPT.format(context=json.dumps(issue_context, indent=2))
    t0 = time.time()
    response = _client.models.generate_content(
        model=settings.AI_MODEL_ID,
        contents=prompt,
        config=types.GenerateContentConfig(temperature=0.3),
    )
    elapsed = (time.time() - t0) * 1000
    result = _parse_json(response.text)
    logger.info(f"draft_complaint: done in {elapsed:.0f}ms dept={result.get('department')}")
    return result


def verify_resolution(issue_description: str, resolution_image_bytes: bytes) -> dict:
    import PIL.Image
    import io

    logger.info(f"verify_resolution: issue={issue_description[:60]} image={len(resolution_image_bytes)} bytes")
    img = PIL.Image.open(io.BytesIO(resolution_image_bytes))
    prompt = RESOLVE_PROMPT.format(issue_description=issue_description)
    t0 = time.time()
    response = _client.models.generate_content(
        model=settings.AI_MODEL_ID,
        contents=[prompt, img],
        config=types.GenerateContentConfig(temperature=0),
    )
    elapsed = (time.time() - t0) * 1000
    result = _parse_json(response.text)
    logger.info(f"verify_resolution: done in {elapsed:.0f}ms verdict={result.get('verdict')}")
    return result


def analyze_description_severity(description: str) -> dict:
    if not description or len(description.strip()) < 5:
        return {"semantic_score": 0.0, "reason": "no significant description"}

    logger.info(f"analyze_description_severity: input={len(description)} chars")
    prompt = SEMANTIC_SEVERITY_PROMPT.format(description=description)
    t0 = time.time()
    try:
        response = _client.models.generate_content(
            model=settings.AI_MODEL_ID,
            contents=prompt,
            config=types.GenerateContentConfig(temperature=0),
        )
        elapsed = (time.time() - t0) * 1000
        result = _parse_json(response.text)
        logger.info(f"analyze_description_severity: done in {elapsed:.0f}ms score={result.get('semantic_score')}")
        return result
    except Exception as e:
        logger.error(f"analyze_description_severity failed: {e}")
        return {"semantic_score": 0.0, "reason": "analysis failed"}

