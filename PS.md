# AI Civic Issue Dashboard & Auto-Complaint System for Mumbai

## Background & Context

Mumbai's 20+ million residents across 24 wards face daily civic failures — potholes, road damage, garbage accumulation that cause accidents, degrade public health, and routinely go unresolved for weeks.

The problem isn't spotting issues. It's the broken chain from spot to fix. Reporting is manual, inconsistent, and inaccessible — most citizens don't know which department to contact or how to file an effective complaint. The most affected — daily commuters, street vendors — lack the time or digital literacy to navigate government portals entirely.

Worse, there's no verification layer. No way to confirm an issue exists at submission, or that it's actually been fixed after action. This enables false reporting, poor prioritization, and zero accountability across the resolution lifecycle.

---

## What You're Building

Build an end-to-end AI system that transforms a citizen's smartphone photo into a routed, verified, and resolved civic complaint automatically.

Your system should be able to:

- Accept user-uploaded geotagged images of civic issues and extract location context from GPS or EXIF data
- Perform hierarchical classification of issues across primary categories (potholes, road damage, garbage) and specific subtypes
- Assign calibrated severity scores and multiply them based on proximity to critical infrastructure
- Display issues on a live dashboard with status tracking across the full resolution lifecycle
- Auto-generate structured, professional complaints routed to the correct municipal department
- Verify resolution authenticity using computer vision, requiring multi-user photographic corroboration from the same area

---

## Rules of Engagement

- Your system must cover all three layers — Detection, Dashboard, and Complaint Generation — as an integrated pipeline, not isolated modules
- Every submitted issue must be timestamped, cross-verified by computer vision, and grouped by geographic proximity to eliminate duplicates
- Complaint generation is the core requirement — a risk flag without a routed, formatted complaint is incomplete
- The resolution lifecycle must be closed: Ticket Raised → Verification → Department Routing → Resolution → User Validation
- Fairness and accountability matter — the system must support multi-user validation to prevent false resolution claims

---

## MVP Checklist

Your solution must demonstrate:

### Layer 1 — Detection (Input & Classification)
- Accept user-uploaded images and extract GPS/EXIF location data automatically
- Hierarchical classification: Level 1 (Pothole / Road Damage / Garbage), Level 2 (specific subtypes such as Broken Road Sign, Illegal Parking, Damaged Road Surface)
- Severity scoring: Low / Medium / High, with infrastructure proximity multipliers (e.g., near school or hospital)

### Layer 2 — Dashboard (Display)
- Clean, functional web UI showing all uploaded issues with image previews, detected type, severity, and current lifecycle status
- Status tracking: Detected → Ready to Report → Escalated
- Automated cross-verification of reported issues using computer vision, with timestamping and geographic clustering to eliminate duplicate submissions
- EXIF/metadata analysis and proximity-based grouping for all incoming images
- Extended lifecycle tracking: Ticket Raised → Verification → Department Routing → Issue Being Solved → User Validation of Resolution
- Data logging infrastructure for dataset curation and predictive readiness

### Layer 3 — AI Complaint Generator (Act)
- One-click complaint generation per detected issue, producing: a professional subject line, a detailed complaint body, the responsible department (e.g., Road Maintenance – BMC), and a suggested escalation target (e.g., portal.mcgm.gov.in)
- Output in both human-readable format (copy/send-ready) and structured JSON with keys: `issue_type`, `severity`, `location`, `department`, `complaint`
- Simulated email escalation is acceptable; live BMC API integration is not required

---

## Brownie Points

Want to go further? Impress us with:

- **Interactive Map View** — visualize clustered issues on OpenStreetMap or Google Maps Static API with simulated or real coordinates
- **Verified Resolution Pipeline** — require citizens to upload a second "verification photo" after BMC marks an issue fixed; use GPS distance rules to confirm authenticity
- **Scene Context & Infrastructure Multiplier** — detect proximity to schools, hospitals, or high-traffic zones and mathematically escalate the severity score with explicit mention in the complaint
- **Multilingual Complaint Generation** — produce complaints in English for senior officials and Marathi for local ward staff simultaneously
- **WhatsApp Submission Channel** — allow citizens to submit photos and receive ticket IDs via a WhatsApp Business webhook, bypassing the browser entirely
- **Predictive Risk Heatmap & Analytics** — use mock historical data to forecast which city grids are most likely to develop new infrastructure issues, displayed as a live heatmap
- **Advanced Pothole Detection** — depth and area analysis for more accurate severity classification beyond simple image classification
- **Gamified User Engagement** — incentivize reporting and resolution validation through a gamified interface with rewards or rankings
- **Cloud-Based Deployment** — deploy on AWS, GCP, or Azure with infrastructure-as-code for scalability and high availability
- **Cost-Efficient Image Storage** — tiered cloud storage with automatic migration of resolved issue images to cold storage, plus deduplication and compression pipelines

---

## Deliverables

By the end of the hackathon, your team must submit:

- A working prototype / demo
- A pitch deck covering your approach, architecture, and modelling decisions
- A live or recorded demo walkthrough (3–5 minutes)