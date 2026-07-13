# NagarSetu 🏙️

**One Photo. One Tap. A Routed BMC Complaint in Seconds.**

> Mumbai AI Civic Issue Reporting & Intelligence Dashboard — DataHack 2026 CoreML Track

NagarSetu is an AI-native civic intelligence platform for the **Brihanmumbai Municipal Corporation (BMC)**. Citizens photograph a road issue, NagarSetu classifies it with on-device ML, plots it on a live ward map, scores its severity using real-world infrastructure data, and generates a formal complaint in English and Marathi — routed to the correct ward officer. Administrators get a predictive risk dashboard to prioritize resources before issues escalate.

---

## ✨ Key Features

| Feature | Description |
|:---|:---|
| 📸 **Photo-First Reporting** | Upload or capture → instant AI classification (Pothole, Road Damage, Garbage) |
| 📱 **WhatsApp Bot** | Full reporting flow via WhatsApp — no app install needed |
| 🗺️ **Live Ward Map** | Issue pins, DBSCAN cluster polygons, heatmap overlays, risk choropleth |
| 🤖 **Hierarchical ML** | 4-model EfficientNet-B0 cascade; Gemma-4 LLM fallback for complex scenes |
| 📊 **Severity Scoring** | 6-factor quantitative formula: infrastructure proximity, semantics, monsoon, community |
| 🔥 **Risk Heatmap** | 250m-grid composite index (OSM roads + land use + weather + issue density) |
| 📄 **Complaint Generator** | AI-drafted formal complaints in English & Marathi for BMC portal submission |
| 🧠 **Predictive Intel** | Random Forest forecasting next-week issue counts per ward |
| 🏅 **Gamification** | CivicPoints, 6 citizen badges, public leaderboard |
| 🌐 **Bilingual UI** | Full English ↔ Marathi toggle across both dashboards |

---

## 🛠️ Tech Stack

| Layer | Technology |
|:---|:---|
| **Frontend** | React 18, Vite, Tailwind CSS, Leaflet.js |
| **Backend** | FastAPI (Python 3.11), Uvicorn, Nginx |
| **Database** | Supabase (PostgreSQL) — 8 tables |
| **Local ML** | PyTorch — 4× EfficientNet-B0 (fine-tuned) |
| **LLM AI** | Google Gemini API (Gemma-4-31b-it) — 4 prompt operations |
| **Storage** | AWS S3 (ap-south-1) |
| **Communication** | Twilio WhatsApp API |
| **Infra Data** | OpenStreetMap Overpass API (24h TTL cache) |
| **Auth** | Supabase Auth (Phone OTP + Admin Email/Password) |
| **Hosting** | AWS EC2 (backend) + Vercel (frontend) |

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────┐
│               CITIZEN CHANNELS                   │
│   React PWA  ←──────→  WhatsApp (Twilio)         │
│       │                      │                   │
│       └──────────┬───────────┘                   │
│                  ▼                               │
│   ┌──────────────────────────────────┐           │
│   │     FastAPI Backend (EC2)        │           │
│   │  ┌──────────┐ ┌──────────────┐  │           │
│   │  │ Local ML │→│ Gemma-4 LLM  │  │           │
│   │  │ 4× EB0   │ │  (fallback)  │  │           │
│   │  └──────────┘ └──────────────┘  │           │
│   │  ┌──────────────────────────┐   │           │
│   │  │ 17 Service Modules       │   │           │
│   │  │ severity · heatmap       │   │           │
│   │  │ clustering · dedup       │   │           │
│   │  │ ward · gamification      │   │           │
│   │  │ predictor · overpass     │   │           │
│   │  └──────────────────────────┘   │           │
│   └──────────┬──────────────────────┘           │
│      ┌───────┼───────┐                          │
│      ▼       ▼       ▼                          │
│   ┌────┐ ┌──────┐ ┌────────┐                    │
│   │ S3 │ │Supa- │ │Overpass│                    │
│   │AWS │ │base  │ │OSM API │                    │
│   └────┘ └──────┘ └────────┘                    │
└──────────────────────────────────────────────────┘
```

---

## ⚙️ Core Pipelines

### 1. Issue Ingestion Pipeline (8 Steps)
```
Image → S3 Upload → Local ML Cascade (4× EfficientNet-B0)
  └─ If conf < 0.50 → Gemma-4 Vision fallback
→ Location Resolution (Manual Pin > EXIF > Device GPS)
→ Ward Assignment (Shapely Point-in-Polygon, 24 wards)
→ Severity Scoring (6-factor formula)
→ Deduplication (50m Haversine, same type)
→ DB Insert + Heatmap Refresh
→ Gamification (Points + Badge check)
```

### 2. Severity Scoring Formula
```
Score = (Base × InfraMultiplier × SemanticBonus × DepthMultiplier
         × CommunityBonus × MonsoonBonus) + DensityBoost
```
- **InfraMultiplier**: Hospital(1.5×), School(1.3×), Junction(1.3×) — weighted by distance (<100m = 1.3×)
- **Tiers**: Critical ≥ 4.5 | High ≥ 3.0 | Standard ≥ 1.8 | Low < 1.8

### 3. Heatmap Risk Index (per 250m cell)
```
Risk = RoadScore×0.4 + SurfaceScore×0.2 + LandUseScore×0.2
       + WeatherRisk×0.1 + IssueDensity×0.1
```

### 4. DBSCAN Clustering
- `eps = 0.0005°` (~55m), `min_samples = 2`
- Full recluster on every new issue insert

### 5. WhatsApp Bot State Machine
```
START → AWAITING_IMAGE → AWAITING_DESC_LOC → finalize_report()
```
- Calls the **same** `create_issue_pipeline()` as the web portal

---

## 📂 Project Structure

```
NagarSetu/
├── backend/
│   ├── main.py                 # FastAPI app + CORS + lifespan
│   ├── routes/                 # 12 route modules
│   │   ├── issues.py           # POST/GET /issues
│   │   ├── complaint.py        # AI complaint + dispatch
│   │   ├── resolve.py          # Resolution verification
│   │   ├── heatmap.py          # Risk grid endpoint
│   │   ├── clusters.py         # DBSCAN clusters
│   │   ├── predictions.py      # Ward risk forecasts
│   │   ├── leaderboard.py      # CivicPoints rankings
│   │   ├── auth.py             # OTP + admin login
│   │   ├── whatsapp.py         # Twilio webhook
│   │   ├── status.py           # Issue lifecycle transitions
│   │   └── geo.py              # Ward GeoJSON serving
│   ├── services/               # 17 service modules
│   │   ├── classifier.py       # 4-model EfficientNet cascade
│   │   ├── ai_service.py       # Gemma-4 (4 prompt operations)
│   │   ├── issue_service.py    # Unified 8-step pipeline
│   │   ├── severity.py         # 6-factor scoring engine
│   │   ├── heatmap.py          # 250m grid risk computation
│   │   ├── clustering.py       # DBSCAN spatial clustering
│   │   ├── dedup.py            # Haversine deduplication
│   │   ├── overpass.py         # OSM infrastructure queries
│   │   ├── ward.py             # Shapely ward assignment
│   │   ├── gamification.py     # Points + badge evaluation
│   │   ├── predictor.py        # Random Forest ward risks
│   │   ├── location.py         # 3-tier GPS resolution
│   │   ├── storage.py          # AWS S3 upload/presign
│   │   ├── weather.py          # Monsoon risk multiplier
│   │   └── whatsapp_service.py # WhatsApp state machine
│   └── config.py               # Environment settings
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── DashboardPage.jsx    # Citizen: feed, map, leaderboard
│   │   │   ├── AdminDashboard.jsx   # Admin: triage, analytics, predictions
│   │   │   ├── ReportPage.jsx       # 3-step upload wizard
│   │   │   ├── CitizenAuthPage.jsx  # Phone OTP login
│   │   │   └── AdminAuthPage.jsx    # Email/password login
│   │   └── components/
│   │       ├── IssueCard.jsx        # Issue card with badges
│   │       ├── IssueDrawer.jsx      # Detail panel + XAI
│   │       ├── ComplaintModal.jsx    # EN/MR complaint tabs
│   │       ├── FilterSheet.jsx      # Multi-filter sheet
│   │       └── analytics/           # WardPerformance, PredictiveIntel, etc.
│   └── package.json
├── models/                          # 4 fine-tuned .pth weights
│   ├── garbage_road_classifier.pth  # L1: 3-class triage
│   ├── garbage_issue.pth            # L2: overflow/pileup
│   ├── other_road_issue.pth         # L2: signs/parking/vandalism
│   └── road_issue.pth              # L2: pothole/cracks (multi-label)
├── ml/                              # Jupyter training notebooks
├── data/                            # Mumbai ward GeoJSON + offices
├── current_state.md                 # Technical specification
└── ppt.md                           # 20-slide presentation content
```

---

## 🚀 Quick Start

### Prerequisites
- Python 3.11+, Node.js 18+, [Bun](https://bun.sh) (or npm)
- Supabase project with schema applied
- AWS S3 bucket + IAM credentials
- Google AI Studio API key (Gemma-4)

### Backend
```bash
cd backend
cp .env.example .env      # Fill in API keys
pip install -r requirements.txt  # or: uv sync
uvicorn main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
bun install               # or: npm install
bun dev                   # or: npm run dev
```

### Environment Variables

**Backend (`backend/.env`)**:
| Variable | Description |
|:---|:---|
| `AI_API_KEY` | Google Gemini API key |
| `AI_MODEL_ID` | `gemma-4-31b-it` |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_KEY` | Service role key |
| `AWS_ACCESS_KEY_ID` | S3 IAM key |
| `AWS_SECRET_ACCESS_KEY` | S3 IAM secret |
| `AWS_REGION` | `ap-south-1` |
| `S3_BUCKET` | `nagarsetu-images` |
| `TWILIO_ACCOUNT_SID` | Twilio SID (for WhatsApp) |
| `TWILIO_AUTH_TOKEN` | Twilio auth token |

---

## 📡 API Endpoints

| Method | Endpoint | Purpose |
|:---|:---|:---|
| `POST` | `/issues` | Create issue (multipart: image + GPS) |
| `GET` | `/issues` | List issues (filters: ward, status, type, tier) |
| `POST` | `/issues/{id}/complaint` | Generate AI complaint (EN + MR) |
| `POST` | `/issues/{id}/dispatch` | Dispatch team → BEING_SOLVED |
| `POST` | `/issues/{id}/resolve` | Resolution photo → AI verification |
| `GET` | `/heatmap` | 250m grid risk cells |
| `GET` | `/clusters` | DBSCAN cluster output |
| `GET` | `/predictions/wards` | Weekly RF ward predictions |
| `GET` | `/leaderboard` | Top citizens/admins by CivicPoints |
| `POST` | `/whatsapp/webhook` | Twilio WhatsApp handler |
| `POST` | `/auth/otp/send` | Send phone OTP |
| `POST` | `/auth/admin/login` | Admin email login |

---

## 🔄 Issue Lifecycle

```
DETECTED → VERIFIED → ROUTED → BEING_SOLVED → PENDING_VALIDATION → RESOLVED
```

| State | Trigger |
|:---|:---|
| DETECTED | Image classified |
| VERIFIED | GPS confirmed, dedup passed |
| ROUTED | AI complaint generated |
| BEING_SOLVED | Team dispatched |
| PENDING_VALIDATION | Resolution photo uploaded, AI uncertain |
| RESOLVED | AI verdict = resolved OR 2+ community confirmations |

---

## 🏅 Gamification

| Action | Points |
|:---|:---|
| Submit new issue | +10 |
| Issue scores Critical | +20 bonus |
| Confirm existing issue | +5 |
| Upload resolution photo | +15 |
| AI verifies resolution | +10 bonus |

**Badges**: 🔍 First Responder · ⚠️ Critical Spotter · 👥 Community Pillar · ✅ Fix Verified · 🏙️ Ward Guardian · 🌧️ Monsoon Hero

---

## 📜 License

Built for DataHack 2026 CoreML Track.

---

*NagarSetu: The bridge between citizen voice and urban action.* 🌉
