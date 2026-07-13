# SOLUTION.md — NagarSetu Implementation Spec

> **One photo. One tap. A routed BMC complaint in seconds.**
> Mumbai AI Civic Issue Dashboard — DataHack 2026

---

## Stack

| Layer | Technology | Notes |
|---|---|---|
| Frontend | React 18 + Vite + Tailwind CSS | PWA via vite-plugin-pwa |
| Maps | Leaflet.js + Carto Dark tiles | Free, no API key |
| Backend | FastAPI (Python 3.11) | REST + SSE |
| Database | Supabase (PostgreSQL) | Hosted, free tier |
| Image Storage | AWS S3 | Required per PS |
| AI Provider | Gemini API (Google) | Model: `gemma-4-31b-it` |
| Backend Host | AWS EC2 | t2.micro or t3.small |
| Frontend Host | Vercel | Free tier |

---

## Model

**Primary model:** `gemma-4-31b-it` via the Gemini API  
**Why:** Multimodal (vision + text), 256K context, commercially permissive (Apache 2.0), available via Google AI Studio and Gemini API. Dense 31B — highest quality in the Gemma 4 family.  
**Fallback:** `gemma-4-26b-a4b-it` (MoE, faster, lower cost if rate limited)

The AI service layer (`services/ai_service.py`) is provider-agnostic — it wraps calls behind a standard interface (`classify_image`, `draft_complaint`, `verify_resolution`). Swapping to a different provider means updating only this file and the env variable `AI_MODEL_ID`.

---

## Folder Structure

```
BrainX/
├── backend/
│   ├── main.py
│   ├── models.py              Supabase/SQLModel schema
│   ├── routes/
│   │   ├── issues.py          POST /issues, GET /issues
│   │   ├── complaint.py       POST /issues/{id}/complaint
│   │   └── resolve.py         POST /issues/{id}/resolve
│   ├── services/
│   │   ├── ai_service.py      Provider-agnostic AI wrapper
│   │   ├── classifier.py      MobileNetV3 pre-classifier (local inference)
│   │   ├── clustering.py      DBSCAN spatial clustering
│   │   ├── predictor.py       Ward risk prediction (sklearn Random Forest)
│   │   ├── severity.py        Scoring + XAI breakdown
│   │   ├── dedup.py           DBSCAN-backed deduplication
│   │   ├── ward.py            Point-in-polygon ward assignment
│   │   ├── heatmap.py         OSM Overpass risk scoring per 250m cell
│   │   └── storage.py         AWS S3 upload/download
│   ├── models/
│   │   ├── civic_classifier.pt        MobileNetV3 fine-tuned weights
│   │   └── ward_risk_predictor.pkl    Serialised sklearn Random Forest
│   ├── ml/
│   │   ├── train_classifier.py        One-time training script
│   │   ├── train_predictor.py         Historical data + RF training
│   │   └── mock_historical_data.csv   Synthetic Mumbai issue history (500+ rows)
│   ├── data/                  GeoJSON files (symlinked from BrainX/data/)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── UploadForm.tsx
│   │   │   ├── MapView.tsx
│   │   │   ├── HeatmapLayer.tsx
│   │   │   ├── IssueCard.tsx
│   │   │   ├── IssueDrawer.tsx
│   │   │   ├── ComplaintModal.tsx
│   │   │   ├── SeverityBadge.tsx
│   │   │   ├── Leaderboard.tsx
│   │   │   └── BadgeToast.tsx
│   │   ├── hooks/
│   │   │   ├── useIssues.ts
│   │   │   └── usePoints.ts
│   │   ├── pages/
│   │   │   ├── Home.tsx
│   │   │   └── Report.tsx
│   │   ├── i18n/
│   │   │   └── strings.ts     EN + MR key-value pairs (~15 strings)
│   │   └── main.tsx
│   └── package.json
├── data/
│   ├── mumbai_wards.geojson
│   └── mumbai_ward_offices.geojson
└── tests/
    └── map_test.html
```

---

## Database Schema (Supabase / PostgreSQL)

**Table: `issues`**

| Column | Type | Notes |
|---|---|---|
| `id` | UUID (PK) | Auto-generated |
| `session_id` | TEXT | Anonymous browser session |
| `image_url` | TEXT | S3 object URL |
| `lat` | FLOAT | From EXIF or pin drop |
| `lng` | FLOAT | |
| `ward` | TEXT | Auto-assigned (e.g. `G/S`) |
| `level1` | TEXT | Pothole / Road Damage / Garbage |
| `level2` | TEXT | Subtype |
| `confidence` | FLOAT | 0.0–1.0 |
| `base_severity` | TEXT | Low / Medium / High |
| `severity_score` | FLOAT | Final computed score |
| `priority_tier` | TEXT | Critical / High / Standard / Low |
| `xai_breakdown` | JSONB | Multiplier step list |
| `infrastructure_nearby` | JSONB | Matched infra nodes |
| `visible_landmarks` | TEXT | From AI |
| `confirmation_count` | INT | Default 0 |
| `status` | TEXT | State machine value |
| `complaint_json` | JSONB | Stored after generation |
| `resolution_url` | TEXT | S3 URL of resolution photo |
| `created_at` | TIMESTAMPTZ | |
| `updated_at` | TIMESTAMPTZ | |

**Table: `status_events`** — append-only log of all state transitions

| Column | Type |
|---|---|
| `id` | UUID (PK) |
| `issue_id` | UUID (FK → issues) |
| `from_status` | TEXT |
| `to_status` | TEXT |
| `triggered_by` | TEXT (`upload` / `dedup` / `complaint` / `resolve` / `community`) |
| `created_at` | TIMESTAMPTZ |

**Table: `heatmap_cells`** — precomputed risk score per 250m cell

| Column | Type | Notes |
|---|---|---|
| `id` | UUID (PK) | |
| `lat` | FLOAT | Cell center |
| `lng` | FLOAT | Cell center |
| `road_score` | FLOAT | From OSM highway tags |
| `surface_score` | FLOAT | From OSM surface tags |
| `land_use_score` | FLOAT | From OSM landuse tags |
| `issue_density` | FLOAT | issues_in_cell / threshold |
| `risk_score` | FLOAT | Weighted composite |
| `computed_at` | TIMESTAMPTZ | For cache invalidation |

**Table: `point_events`** — immutable log of all point transactions

| Column | Type | Notes |
|---|---|---|
| `id` | UUID (PK) | |
| `session_id` | TEXT | Citizen or admin session |
| `action` | TEXT | e.g. `issue_submit`, `confirm`, `resolve` |
| `points` | INT | Points awarded (positive) |
| `issue_id` | UUID (FK, nullable) | |
| `created_at` | TIMESTAMPTZ | |

**Table: `badges`** — one row per badge unlock per session

| Column | Type | Notes |
|---|---|---|
| `id` | UUID (PK) | |
| `session_id` | TEXT | |
| `badge_key` | TEXT | e.g. `critical_spotter`, `ward_guardian` |
| `unlocked_at` | TIMESTAMPTZ | |

**Table: `clusters`** — DBSCAN spatial cluster output (replaced on each re-run)

| Column | Type | Notes |
|---|---|---|
| `id` | UUID (PK) | |
| `cluster_label` | INT | DBSCAN label (-1 = noise) |
| `centroid_lat` | FLOAT | |
| `centroid_lng` | FLOAT | |
| `issue_count` | INT | |
| `dominant_type` | TEXT | Most common level1 in cluster |
| `aggregate_score` | FLOAT | Mean severity_score of members |
| `computed_at` | TIMESTAMPTZ | |

**Table: `ward_predictions`** — Random Forest output per ward per week

| Column | Type | Notes |
|---|---|---|
| `id` | UUID (PK) | |
| `ward` | TEXT | Ward code |
| `week_start` | DATE | ISO week start |
| `predicted_count` | INT | Predicted issues next 7 days |
| `predicted_tier` | TEXT | Low / Medium / High / Critical |
| `feature_importances` | JSONB | Top RF features for XAI display |
| `computed_at` | TIMESTAMPTZ | |

---

## Infrastructure (AWS)

**S3:**
- Bucket: `nagarsetu-images`
- Two prefixes: `/uploads/` (original reports) and `/resolutions/` (resolution photos)
- Public read on image URLs; signed URLs for uploads
- CORS configured for frontend domain

**EC2:**
- Instance: t3.small (2 vCPU, 2GB RAM — sufficient for FastAPI + model calls)
- FastAPI served via `uvicorn` behind `nginx` reverse proxy
- Supabase connection from EC2 via connection string in `.env`
- SSH key-pair deployment; no containerisation required for hackathon

---

## API Contracts

### `POST /issues`
- **Input:** `multipart/form-data` — image file, optional lat/lng, session_id
- **Processing:** S3 upload → AI classification → EXIF extraction → ward assignment → severity scoring → dedup check → heatmap cell update → point award → badge check → Supabase insert
- **Output:** Full issue object (id, ward, level1, level2, confidence, priority_tier, severity_score, xai_breakdown, status, points_earned, badges_unlocked)

### `GET /issues`
- **Query params:** `ward`, `level1`, `status`, `min_tier`, `limit`, `offset`
- **Output:** Paginated list of issue objects

### `POST /issues/{id}/complaint`
- **Input:** None (uses stored context)
- **Processing:** Context assembly → AI text call → store complaint_json
- **Output:** Structured complaint object (English body, Marathi body, department, BMC category, escalation contact, SLA)

### `POST /issues/{id}/resolve`
- **Input:** `multipart/form-data` — resolution_image, session_id
- **Processing:** GPS proximity check (100m) → S3 upload → AI vision verification → status update → point award → badge check → SSE event emit
- **Output:** `{ verdict: resolved | uncertain | rejected, ai_reason, new_status, points_earned, badges_unlocked }`

### `GET /issues/{id}/events` (SSE)
- **Output:** Server-sent event stream of status transitions for real-time UI updates

### `GET /heatmap`
- **Query params:** `bounds` (optional — NE/SW lat-lng box), `max_age_hours` (default 24)
- **Processing:** Return all heatmap_cells within bounds, filtered by computed_at recency
- **Output:** `[{ lat, lng, risk_score }]` — formatted for Leaflet.heat

### `GET /leaderboard`
- **Query params:** `persona` (`citizen` | `admin`), `limit` (default 10)
- **Processing:** Aggregate point_events by session_id, sum points, join badges, rank
- **Output:** Ranked list with session display name, total_points, top 3 badge_keys

### `GET /users/{session_id}/stats`
- **Output:** total_points, rank, all badges unlocked (with unlock timestamps), issues submitted, confirmations, resolutions

### `GET /clusters`
- **Query params:** `ward` (optional), `min_size` (default 2)
- **Output:** `[{ cluster_label, centroid_lat, centroid_lng, issue_count, dominant_type, aggregate_score }]`

### `GET /predictions/wards`
- **Query params:** `week_start` (ISO date, defaults current week)
- **Output:** `[{ ward, predicted_count, predicted_tier, feature_importances }]` — one row per ward, for choropleth rendering

---

## AI Service Interface

File: `services/ai_service.py` — provider agnostic, model configurable via `AI_MODEL_ID` env var.

**Three operations exposed:**

1. **`classify_image(image_bytes)`** → Returns: level1, level2, confidence, base_severity, affected_area, visible_landmarks, infrastructure_context, is_monsoon_related

2. **`draft_complaint(issue_context_dict)`** → Returns: subject_line, complaint_body_english, complaint_body_marathi, department, bmc_category, escalation_target, suggested_sla

3. **`verify_resolution(issue_description, resolution_image_bytes)`** → Returns: verdict (resolved / not_resolved / uncertain), reason

All three calls use the same model endpoint. Temperature is 0 for classification and verification, 0.3 for complaint drafting. All expect strict JSON responses — no markdown wrapping.

---

## AI Prompts (Spec, no code)

### Classification Prompt (Vision)
- Instructs the model to act as a Mumbai civic infrastructure classifier
- Returns strict JSON only — no preamble
- Allowed level1 values: `Pothole`, `Road Damage`, `Garbage / Waste`
- Level2 values scoped per level1 (see below)
- Model must return null for uncertain fields, not guess
- If `is_monsoon_related: true`, severity floor is Medium

**Level2 allowed values:**

| Level 1 | Level 2 options |
|---|---|
| Pothole | Shallow Pothole, Deep Pothole, Edge Crumbling, Submerged Pothole |
| Road Damage | Broken Road Sign, Damaged Surface, Missing Manhole Cover, Flooded Road |
| Garbage / Waste | Overflowing Bin, Illegal Dumping, Drain Blockage, Roadside Littering |

### Pothole Depth Prompt (Vision — only when level1 == Pothole)
- Estimates depth category: surface crack / shallow <5cm / deep 5–15cm / severe >15cm
- Returns estimated diameter in cm if determinable
- Returns a depth multiplier (1.0 / 1.1 / 1.3 / 1.5) for use in severity calculation

### Complaint Generation Prompt (Text)
- Model acts as a senior BMC complaint officer
- Receives full issue context JSON as input
- Complaint body must reference: severity score, infrastructure proximity, BMC 48-hour mandate for Critical issues, portal.mcgm.gov.in
- Marathi body uses formal civic register — "B.M.C.", "Ward Officer", standard civic terminology
- Returns: subject_line, complaint_body_english, complaint_body_marathi, department, bmc_category (exact BMC portal dropdown value), escalation_target, suggested_sla

### Resolution Verification Prompt (Vision)
- Receives issue type/description + resolution photo
- Returns one of three verdicts: `resolved`, `not_resolved`, `uncertain`
- Model is explicitly instructed not to return "I cannot determine" — must commit to a verdict
- Returns a one-sentence reason

---

## CoreML Layer

Three ML components covering the CoreML domain, integrated into the main pipeline.

---

### 1. MobileNetV3 Pre-Classifier (`services/classifier.py`)

**Purpose:** Local image classification that runs before the LLM. If confidence ≥ 0.85, the Gemma 4 call is skipped entirely — reducing latency and API cost.

**Model:** MobileNetV3-Small, fine-tuned on 3 classes: `Pothole`, `Road Damage`, `Garbage / Waste`.

**Training:** Public civic/pothole datasets from Kaggle, minimum 200 images per class, augmented with flips, brightness shifts, crop jitter. Script: `ml/train_classifier.py`. Weights saved to `models/civic_classifier.pt`.

**Inference flow per upload:**
1. Resize image to 224×224, normalise with ImageNet mean/std
2. Forward pass through MobileNetV3-Small
3. Softmax → top-1 class probability
4. If confidence ≥ 0.85 → use local result, `classifier_source = "local"`
5. If confidence < 0.85 → fall through to Gemma 4 Vision, `classifier_source = "llm"`

**Added to issue record:** `local_confidence` (float), `classifier_source` (`local` | `llm`).

**XAI display in issue drawer:** "Pre-screened by local classifier (94% confident)" or "Classified by Gemma 4 (local model uncertain)".

---

### 2. DBSCAN Spatial Clustering (`services/clustering.py`)

**Purpose:** Discover natural issue hot zones from GPS point clouds without a fixed radius. More principled than fixed-radius dedup.

**Algorithm:** sklearn DBSCAN on `(lat, lng)` of all open issues.

**Parameters:**
- `eps`: 0.0005° (~55m at Mumbai latitude)
- `min_samples`: 2
- Distance metric: Haversine

**When it runs:** Background task after every new issue insert. Full recluster of all open issues. Writes to `clusters` table (full replace per run).

**Outputs per cluster:** centroid (lat/lng), issue_count, dominant_type, aggregate_score. Label -1 = noise (unclustered).

**Frontend:** Cluster convex-hull polygons as shaded map areas. Cluster cards in sidebar. Replaces fixed-radius dedup — new issue falling within `eps` of existing cluster merges into it (confirmation_count++).

---

### 3. Ward Risk Prediction — Random Forest (`services/predictor.py`)

**Purpose:** Supervised ML predicting next-week issue count per ward from historical patterns.

**Model:** sklearn `RandomForestRegressor`, output thresholded to tier (Low / Medium / High / Critical).

**Features per training row:** `ward` (label-encoded), `week_of_year`, `month`, `is_monsoon` (June–Sep flag), `prev_1w_count`, `prev_4w_avg`, `prev_4w_max`, `dominant_type` (encoded).

**Training data:** `ml/mock_historical_data.csv` — 500+ synthetic rows across 24 wards with realistic Mumbai issue rates and monsoon seasonality. Script: `ml/train_predictor.py`. Saved to `models/ward_risk_predictor.pkl`, loaded at FastAPI startup.

**Inference:** Runs once per week (startup trigger or cron). Writes 24 prediction rows to `ward_predictions`.

**XAI:** `feature_importances` from RF stored per row, shown in predictions sidebar: "Top factors: week_of_year (32%), prev_4w_avg (28%), is_monsoon (21%)".

**Frontend:** Ward choropleth (light→dark navy = low→high predicted risk). Hover tooltip shows count + top features. Predictions sidebar tab: table of all 24 wards with tier and trend arrow.

---

## Severity Scoring Logic

**Step 1 — Base score from model:**

| AI verdict | Base score |
|---|---|
| Low | 1.0 |
| Medium | 2.0 |
| High | 3.0 |

**Step 2 — Infrastructure proximity (live Overpass API):**

Query OSM Overpass for hospitals, schools, junctions, and arterial roads within a 500m search radius of the issue GPS coordinates. From all results, find the **single nearest node** across all types.

| Infrastructure type | OSM tags queried | Weight |
|---|---|---|
| Hospital | `amenity=hospital`, `healthcare=hospital` | 1.5× |
| School | `amenity=school` | 1.3× |
| Major junction | `highway=traffic_signals` or `junction=yes` | 1.3× |
| Arterial road | `highway=primary` or `highway=trunk` | 1.2× |

Apply a **distance factor** to the nearest node based on how close it is:

| Distance to nearest node | Distance factor |
|---|---|
| < 100m | 1.3× |
| 100m – 500m | 1.1× |
| > 500m (or none found) | 1.0× |

`infra_multiplier = infra_weight × distance_factor`

**Density boost (additive, applied after the multiplier):**
Count all hospitals within 500m. Add `count × 0.05`, capped at +0.3.
Count all schools within 500m. Add `count × 0.05`, capped at +0.2.
The density boost is added to the final score, not multiplied.

**Step 3 — Pothole depth bonus (only when level1 == Pothole):**
Secondary AI vision call returns a depth_multiplier: 1.0 / 1.1 / 1.3 / 1.5 based on depth category.

**Step 4 — Community confirmation bonus:**
If `confirmation_count >= 2`, multiply by 1.2 once.

**Step 5 — Monsoon bonus (June–September):**
If `is_monsoon_related: true` and level1 is `Road Damage` or `Garbage / Waste`, multiply by 1.3.

**Final score computation:**
`score = base × infra_multiplier × depth_multiplier × community_bonus × monsoon_bonus + density_boost`

**Final tier:**

| Score | Tier |
|---|---|
| ≥ 4.5 | Critical |
| ≥ 3.0 | High |
| ≥ 1.8 | Standard |
| < 1.8 | Low |

**XAI breakdown stored and displayed as a plain sentence:**
`"Base: High (3.0) × Hospital 80m (1.5 × 1.3) × Community ×2 (1.2) + density boost (+0.15) = 7.2 → Critical"`


---

---

## Heatmap System

### Pipeline (per 250m cell, runs on every new issue upload)

Triggered as a background task after a new issue is inserted. The cell center is snapped to the nearest 250m grid point from the issue's GPS coordinates.

**Step 1 — Road Intelligence (Overpass API)**
Query OSM for all roads within 250m of cell center using tag `["highway"]`. Extract `highway` type and `surface` tag. Average scores across all roads found:
- Highway score: motorway → 0.9, trunk → 0.85, primary → 0.7, secondary → 0.5, service → 0.3
- Surface score: dirt → 1.0, gravel → 0.9, asphalt → 0.6, concrete → 0.3

**Step 2 — Land Use (Overpass API)**
Query OSM for all `["landuse"]` polygons within 250m. Average scores:
- commercial → 0.8, industrial → 0.6, residential → 0.5

**Step 3 — Issue Density (Internal)**
Count all open issues within 250m cell from the `issues` table. `issue_density = count / 5` (threshold = 5, capped at 1.0).

**Step 4 — Composite risk score**
`risk_score = road_score × 0.5 + surface_score × 0.2 + land_use_score × 0.2 + issue_density × 0.1`

**Step 5 — Upsert**
Insert or update the `heatmap_cells` row for this cell. `computed_at` refreshed on every upsert.

### Frontend (Leaflet.heat)

- `HeatmapLayer.tsx` fetches `GET /heatmap` and passes `[lat, lng, risk_score]` tuples to `L.heatLayer()`
- Toggle button on map: **Markers** ↔ **Heatmap** ↔ **Predictions** (three states)
- Heatmap gradient: blue (0) → yellow (0.5) → red (1.0)
- Radius passed to Leaflet.heat: `125` (half the 250m cell)

### Caching

Overpass API responses for road and land-use data are cached per cell for 24 hours in memory (or Redis if available). Issue density is always recomputed live from DB.

---

## Gamification System

### CivicPoints — Citizen

| Action | Points |
|---|---|
| Submit new issue (non-duplicate) | 10 |
| Submitted issue reaches Critical tier | +20 bonus |
| Confirm an existing issue | 5 |
| Upload resolution photo | 15 |
| Resolution verified resolved by AI | +10 bonus |
| Resolution confirmed by 2+ community votes | +5 bonus |

### CivicPoints — Admin

| Action | Points |
|---|---|
| Resolve Critical issue within SLA (24h) | 30 |
| Resolve High issue within SLA (48h) | 20 |
| Resolve Standard issue within SLA (72h) | 10 |
| First to respond to a new issue in ward | +10 |
| All issues in ward resolved within 7 days | +50 |

### Badges — Citizen

| Badge key | Display name | Criteria |
|---|---|---|
| `first_responder` | 🔍 First Responder | First person to report any issue |
| `critical_spotter` | ⚠️ Critical Spotter | Reported issue that scored Critical tier |
| `community_pillar` | 👥 Community Pillar | 10 total issue confirmations |
| `fix_verified` | ✅ Fix Verified | 5 resolutions credited to session |
| `ward_guardian` | 🏙️ Ward Guardian | 10 issues reported in a single ward |
| `monsoon_hero` | 🌧️ Monsoon Hero | Reported during June–September |
| `streak_keeper` | 🔥 Streak Keeper | Issues on 3 consecutive calendar days |

### Badges — Admin

| Badge key | Display name | Criteria |
|---|---|---|
| `quick_fix` | ⚡ Quick Fix | Critical issue resolved within 6 hours |
| `ward_champion` | 🏆 Ward Champion | 0 open Critical issues in ward for 7 days |
| `responsive_officer` | 🤝 Responsive Officer | 20+ issues responded to |
| `zero_backlog` | 🌟 Zero Backlog | All open issues in ward cleared |

### Backend logic

- `award_points(session_id, action, issue_id)` — inserts into `point_events`, then calls `check_badges(session_id)`
- `check_badges(session_id)` — runs badge criteria queries, inserts new rows into `badges` for newly unlocked ones, returns list of newly unlocked badge keys
- Both called inline after issue creation and resolution (within the same request, not background)
- Response always includes `points_earned` and `badges_unlocked` so the frontend can show toasts immediately

### Frontend UX

- Toast notification on every point award: `"+10 CivicPoints 🎉"`
- Badge modal on first unlock: full-screen overlay with badge icon, name, and description
- Leaderboard panel on dashboard: top 10 by total_points, persona toggle (Citizen / Admin), shows badge icons inline
- Points + rank ticker in page header (syncs via `GET /users/{session_id}/stats` on load)

---

## Ward Assignment

Source: `data/mumbai_wards.geojson` (24 polygon features, `NAME` property = exact BMC ward code)

Process: Shapely point-in-polygon check on every new issue upload using GPS coordinates. Auto-assigns the ward without user input. Falls back to `"Unknown"` if coordinates fall outside all ward boundaries (sea, Thane border).

**24 wards:** `A B C D E F/N F/S G/N G/S H/E H/W K/E K/W L M/E M/W N P/N P/S R/N R/S R/C S T`

After ward assignment, the matching ward office contact is fetched from `data/mumbai_ward_offices.geojson` and stored with the ticket. This provides the real board line number and control room number for the complaint escalation field.

---

## BMC Complaint Form Mapping

The complaint generator must use these exact BMC dropdown values:

| NagarSetu Level 1 | BMC Category |
|---|---|
| Pothole | Roads |
| Road Damage | Roads |
| Garbage / Waste | SWM |
| Drain Blockage | Drainage |
| Missing Manhole Cover | Drainage |
| Flooded Road | Drainage |

**Salutation options (for formal letter header):** Mr / Mrs / Ms / Dr / Kum / Smt  
**Complaint portal:** `portal.mcgm.gov.in`  
**Pothole-specific WhatsApp:** 8999228999  
**BMC Helpline:** 1916  
**Pothole SLA (public commitment):** 48 hours

---

## Geographic Deduplication

On every new upload, the server computes Haversine distance between the incoming GPS coordinates and all open issues of the same level1 type.

- **Match threshold:** 50m radius, same level1 type
- **On match:** Incoming upload is merged into the existing issue — confirmation_count incremented, new photo appended to gallery, reporter shown "Already reported — your confirmation is logged"
- **On merge:** Severity score recomputed with updated confirmation_count
- **No match:** New issue record created

---

## Lifecycle State Machine

```
DETECTED → VERIFIED → ROUTED → BEING_SOLVED → PENDING_VALIDATION → RESOLVED
```

| State | Trigger |
|---|---|
| DETECTED | Image uploaded, classification complete |
| VERIFIED | Dedup check passed, GPS confirmed |
| ROUTED | Complaint generated and department assigned |
| BEING_SOLVED | Manual trigger (demo button, or BMC integration) |
| PENDING_VALIDATION | Resolution photo uploaded, AI verdict = uncertain |
| RESOLVED | AI verdict = resolved, or 2+ community confirmations |

Every transition is logged to `status_events` with timestamp.

---

## Marathi UI Toggle

A simple language switch (EN ↔ MR) that swaps approximately 15 hardcoded UI strings:
- Status labels (Detected, Verified, Resolved, etc.)
- Button text (Upload, Generate Complaint, Confirm Issue, Mark Resolved)
- Severity tier names
- Error messages (GPS missing, location mismatch)

Stored in a flat `strings.ts` file with EN and MR keys. A React context holds the active language. **Not** a full i18n implementation — no locale routing, no plural handling, no date/number formatting, no translation file format.

---

## Environment Variables

**Backend (`backend/.env`):**

| Variable | Value |
|---|---|
| `AI_MODEL_ID` | `gemma-4-31b-it` |
| `AI_API_KEY` | Gemini API key |
| `AWS_ACCESS_KEY_ID` | IAM user key |
| `AWS_SECRET_ACCESS_KEY` | IAM user secret |
| `AWS_REGION` | `ap-south-1` (Mumbai) |
| `S3_BUCKET` | `nagarsetu-images` |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SERVICE_KEY` | Service role key |

**Frontend (`frontend/.env`):**

| Variable | Value |
|---|---|
| `VITE_API_URL` | EC2 public IP or domain |
| `VITE_DEFAULT_LANG` | `en` |

---

## Build Order & Checkpoints

### Phase 1 — Project Setup

- [ ] Init Vite + React + Tailwind, push to `dev/frontend`
- [ ] FastAPI skeleton with `/health` endpoint, push to `dev/backend`
- [ ] Supabase project — all 7 tables applied (issues, status_events, heatmap_cells, point_events, badges, clusters, ward_predictions)
- [ ] S3 bucket `nagarsetu-images` with CORS, prefixes `uploads/` and `resolutions/`
- [ ] EC2 t3.small running FastAPI behind nginx

**✅ Checkpoint 1A:** `GET /health` → 200 from EC2 public IP. Frontend loads on localhost. All 7 Supabase tables exist.

---

### Phase 2 — CoreML Foundation

- [ ] Curate training data: civic images from Kaggle, 3 classes, augment to 200+ per class
- [ ] `ml/train_classifier.py` → MobileNetV3-Small fine-tuned → `models/civic_classifier.pt`
- [ ] Generate `ml/mock_historical_data.csv` (500+ rows, 24 wards, 2yr synthetic history with monsoon)
- [ ] `ml/train_predictor.py` → Random Forest trained → `models/ward_risk_predictor.pkl`
- [ ] `services/classifier.py`: `predict(image_bytes)` → `{level1, confidence, classifier_source}`
- [ ] `services/predictor.py`: `predict_ward_risks()` → writes 24 rows to `ward_predictions`
- [ ] `services/clustering.py`: `run_dbscan(issues)` → writes cluster output to `clusters` table
- [ ] Unit tests: 3 test inputs per service, all passing

**✅ Checkpoint 2A:** Local classifier returns correct label + confidence for 5 test images. Predictor writes 24 ward rows to Supabase. DBSCAN clusters 10 mock GPS points without error.

---

### Phase 3 — Detection Pipeline

- [ ] `POST /issues`: local classifier → if confidence < 0.85, Gemma 4 fallback → severity scoring (all steps, live Overpass) → ward assignment → DBSCAN recluster → Supabase insert
- [ ] `ai_service.py` `classify_image()` implemented (Gemma 4 fallback path)
- [ ] `classifier_source` and `local_confidence` stored on issue record

**✅ Checkpoint 3A:** Clear pothole photo → `classifier_source: "local"`. Ambiguous image → `classifier_source: "llm"`. Full severity XAI breakdown in API response.

---

### Phase 4 — Map + Upload UI

- [ ] `MapView.tsx`: Leaflet + Carto dark tiles + ward GeoJSON overlay with permanent labels
- [ ] Issue markers coloured by priority tier, Critical = red pulse animation
- [ ] `UploadForm.tsx`: 3-step wizard (Photo → Location → Review with AI result preview)
- [ ] EXIF GPS attempt on step 1, pin-drop fallback on step 2
- [ ] Optimistic map pin on submit

**✅ Checkpoint 4A:** Upload on mobile → AI result visible in wizard step 3 before submit → pin appears in correct ward within 10 seconds.

---

### Phase 5 — Dashboard + Clusters

- [ ] Issue cards sidebar, priority-sorted, filter pills
- [ ] `IssueDrawer.tsx`: image, classifier source note, XAI breakdown, lifecycle stepper, 3 action buttons
- [ ] SSE live status badge updates (`GET /issues/{id}/events`)
- [ ] DBSCAN cluster convex-hull polygons on map
- [ ] Clusters sidebar tab + `GET /clusters` endpoint

**✅ Checkpoint 5A:** Two uploads within DBSCAN eps of same type → cluster polygon on map. Cluster card shows count + dominant type.
**✅ Checkpoint 5B:** XAI drawer shows full multiplier chain and classifier source note.

---

### Phase 6 — Ward Risk Predictions UI

- [ ] Ward choropleth: boundaries filled by `predicted_tier` colour intensity
- [ ] Hover tooltip: ward name, predicted count, top 2 RF feature importances
- [ ] Predictions sidebar tab: table of all 24 wards with tier + trend arrow
- [ ] `GET /predictions/wards` endpoint

**✅ Checkpoint 6A:** Map shows ward choropleth — historically high-issue wards visibly darker. Tooltip displays prediction and RF feature importances.

---

### Phase 7 — Complaint Generator

- [ ] `draft_complaint` in `ai_service.py` implemented
- [ ] `POST /issues/{id}/complaint` endpoint working
- [ ] Ward officer contact (board line + control room from GeoJSON) in escalation_target
- [ ] `ComplaintModal.tsx`: EN / MR / JSON tabs, Copy button, mailto button

**✅ Checkpoint 7A:** Generate Complaint on Critical issue → correct BMC category, real ward officer phone number, valid Marathi body.

---

### Phase 8 — Resolution Pipeline

- [ ] `POST /issues/{id}/resolve`: GPS check (100m) → S3 upload → Gemma 4 verify → status update → SSE emit
- [ ] GPS mismatch rejection with error shown in UI
- [ ] AI verdict shown: "AI check: Likely resolved"
- [ ] Before/after photos side-by-side in issue drawer

**✅ Checkpoint 8A:** Resolution photo from >100m → rejected with clear error message.
**✅ Checkpoint 8B:** Valid resolution photo → RESOLVED in `status_events` log, map pin turns green.

---

### Phase 9 — Heatmap Layer

- [ ] `heatmap.py`: Overpass queries for road + land-use per 250m cell, composite formula, upsert
- [ ] Background task triggered on new issue insert
- [ ] `HeatmapLayer.tsx`: `GET /heatmap` → `L.heatLayer()` with blue→yellow→red gradient
- [ ] Map toggle: 4 modes — Markers / Heatmap / Clusters / Predictions

**✅ Checkpoint 9A:** Upload near primary road → heatmap cell with elevated risk appears. All 4 map modes toggle cleanly.

---

### Phase 10 — Gamification

- [ ] `award_points()` + `check_badges()` in issue creation and resolution flows
- [ ] `GET /leaderboard` + `GET /users/{session_id}/stats` endpoints
- [ ] `BadgeToast.tsx` unlock overlay, `Leaderboard.tsx` with citizen/admin toggle
- [ ] Points ticker in page header

**✅ Checkpoint 10A:** Critical issue submit → "+10 CivicPoints" toast → "+20 bonus" → "⚠️ Critical Spotter" badge modal in sequence.
**✅ Checkpoint 10B:** Leaderboard ranks sessions by total points with correct badge display.

---

### Phase 11 — Polish + PWA

- [ ] Marathi toggle (15 strings in `strings.ts`)
- [ ] PWA manifest + service worker (offline caches last 50 issues)
- [ ] Leaflet.markercluster for dense map areas
- [ ] Pre-seeded demo data: 8 real Mumbai coordinates (diverse wards, types, severities)
- [ ] Warli art SVG empty states, card loading skeletons

**✅ Checkpoint 11A:** App installs as PWA on Android Chrome.
**✅ Checkpoint 11B:** Seeded issues make map look live on first load. Ward choropleth predictions visible immediately.

---

### Phase 12 — Stretch Goals

- [ ] Pothole depth estimator (secondary Gemma 4 vision call → depth_multiplier applied to severity)
- [ ] 30-day predictive risk heatmap overlay
- [ ] Recorded demo walkthrough video

---

## Demo Script (5 minutes)

1. **Map loaded** — seeded issues across wards, ward choropleth active ("G/S: High risk this week"). Toggle to heatmap → density visible.
2. **Upload pothole photo** → Step 3: "Local classifier: Pothole (94% confident)". XAI: "Base 3.0 × Hospital 80m (1.5×1.3) = 5.85 → Critical". Toast: "+10 CivicPoints".
3. **DBSCAN cluster** — second upload nearby merges → cluster polygon appears. Cluster card: "3 issues · Pothole · Score 5.4".
4. **Generate Complaint** → English + Marathi tabs, ward G/S officer board line pre-filled, BMC category: "Roads".
5. **Resolve** → valid photo → AI "Likely resolved" → status RESOLVED → pin turns green → leaderboard rank updates.

---

*SOLUTION.md v1.2 — CoreML layer added (MobileNetV3 + DBSCAN + Random Forest)*


### Phase 1 — Project Setup

- [ ] Init Vite + React + Tailwind, push to `dev/frontend`
- [ ] FastAPI skeleton with `/health` endpoint, push to `dev/backend`
- [ ] Supabase project created, schema applied (all 5 tables: issues, status_events, heatmap_cells, point_events, badges)
- [ ] S3 bucket created with CORS config
- [ ] EC2 instance up, FastAPI running behind nginx

**✅ Checkpoint 1A:** `GET /health` returns 200 from EC2 public IP. Frontend loads on localhost. All 5 Supabase tables exist.

---

### Phase 2 — AI Classification Pipeline

- [ ] `ai_service.py` implemented with `classify_image` method using `gemma-4-31b-it`
- [ ] Classification prompt returns valid JSON for 5 test images
- [ ] `POST /issues` endpoint: S3 upload → AI classify → Supabase insert
- [ ] Ward assignment logic working against `mumbai_wards.geojson`
- [ ] Basic severity scoring (Steps 1 + 2 only)

**✅ Checkpoint 2A:** Upload a test image via curl → valid JSON response with level1, level2, ward, severity_score, priority_tier stored in Supabase.

---

### Phase 3 — Map + Upload UI

- [ ] `MapView.tsx`: Leaflet + Carto dark tiles + ward boundary GeoJSON overlay
- [ ] Issues from API plotted as coloured markers by priority tier
- [ ] `UploadForm.tsx`: camera/file picker, EXIF GPS extraction attempt, pin-drop fallback
- [ ] Upload connects to `POST /issues` — new pin appears on map after upload

**✅ Checkpoint 3A:** Upload photo on mobile → issue appears on map in correct ward within 10 seconds. Marker colour matches priority tier.

---

### Phase 4 — Dashboard

- [ ] Issue cards sidebar sorted by priority tier
- [ ] `IssueDrawer.tsx`: slide-over with image, classification, XAI breakdown, lifecycle tracker
- [ ] Filter panel: by ward, level1, status, tier
- [ ] Status badge updates on SSE events (no page refresh)
- [ ] Haversine dedup logic active on backend

**✅ Checkpoint 4A:** Two uploads within 50m of same type → second upload merges, confirmation_count = 2, single marker on map.  
**✅ Checkpoint 4B:** XAI breakdown string visible in issue drawer ("Base: High (3.0) × …").

---

### Phase 5 — Complaint Generator

- [ ] `draft_complaint` in `ai_service.py` implemented
- [ ] `POST /issues/{id}/complaint` endpoint working
- [ ] Ward office contact (board line + control room) included in escalation_target
- [ ] `ComplaintModal.tsx`: English / Marathi / JSON tabs, copy button, mailto button

**✅ Checkpoint 5A:** "Generate Complaint" on a Critical issue produces properly addressed Marathi + English complaint with correct BMC category and real ward officer phone number.

---

### Phase 6 — Resolution Pipeline

- [ ] `POST /issues/{id}/resolve` endpoint: GPS check → S3 upload → AI verify → status update
- [ ] GPS mismatch rejection (>100m) with error message shown in UI
- [ ] AI verdict displayed in UI ("AI check: Likely resolved")
- [ ] Before/after photo side-by-side in drawer when resolved

**✅ Checkpoint 6A:** Resolution photo from wrong location is rejected.  
**✅ Checkpoint 6B:** Valid resolution photo moves status to RESOLVED, event appears in `status_events` log.

---

### Phase 7 — Heatmap Layer

- [ ] `heatmap.py` service: Overpass API calls for road + land-use, composite score formula
- [ ] `heatmap_cells` upsert logic, triggered as background task on new issue
- [ ] `GET /heatmap` endpoint
- [ ] `HeatmapLayer.tsx`: fetch heatmap data, pass to Leaflet.heat
- [ ] Map toggle: Markers ↔ Heatmap (two states for Phase 7, Predictions in Phase 8)

**✅ Checkpoint 7A:** Upload issue near a primary road → heatmap cell appears at that location with elevated risk_score. Toggle switches cleanly between pins and heatmap.

---

### Phase 8 — Gamification

- [ ] `point_events` + `badges` tables seeded with schema
- [ ] `award_points()` + `check_badges()` backend functions
- [ ] Inline point award on `POST /issues` and `POST /issues/{id}/resolve`
- [ ] `GET /leaderboard` + `GET /users/{session_id}/stats` endpoints
- [ ] `BadgeToast.tsx`: badge unlock modal
- [ ] `Leaderboard.tsx`: citizen/admin toggle, top 10 list with badge icons
- [ ] Points ticker in header

**✅ Checkpoint 8A:** Submit new issue → toast shows "+10 CivicPoints". Submit Critical issue → second toast "+20 bonus + ⚠️ Critical Spotter badge unlocked".  
**✅ Checkpoint 8B:** Leaderboard shows session ranked with correct point total and badges.

---

### Phase 9 — Polish + PWA

- [ ] Marathi toggle (15 strings in `strings.ts`)
- [ ] PWA manifest + service worker (offline map caches last 50 issues)
- [ ] Marker clustering for dense areas (Leaflet.markercluster)
- [ ] Pre-seeded demo data (8 real Mumbai coordinate issues, diverse wards + types)

**✅ Checkpoint 9A:** App installs as PWA on Android Chrome. Add to Home Screen works.

---

### Phase 10 — Stretch Goals (if ahead)

- [ ] Predictive risk heatmap layer (mock historical data, 30-day projection)
- [ ] Pothole depth estimator (secondary AI vision call, depth_multiplier applied)
- [ ] Recorded walkthrough video

---

## Demo Script (5 minutes)

1. Open app — map shows 8 seeded issues across Mumbai wards in correct locations
2. Upload fresh pothole photo → AI classifies → Critical badge appears → XAI panel: "Base: High (3.0) × Hospital 180m (1.5×) = 4.5 → Critical"
3. Generate Complaint → show English tab + Marathi tab + real ward G/S control room number
4. Upload resolution photo (correct location) → AI verdict shown → status → RESOLVED live on map
5. Toggle to Marathi → key UI strings switch language

---

*SOLUTION.md v1.1 — team review before build starts*
