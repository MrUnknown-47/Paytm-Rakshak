<div align="center">

# Paytm Rakshak

### AI-Powered UPI Fraud Prevention & Investigation Platform

**"Your AI-powered shield against digital payment fraud."**

**Paytm Hackathon Project (Independent Prototype)**

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)
![LightGBM](https://img.shields.io/badge/LightGBM-4.7-9ACD32)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-WCAG_2.1_AA-2EAD33)

[Live Architecture](docs/ARCHITECTURE.md) · [Model Card](docs/MODEL_CARD.md) · [Evaluation Pack](docs/reports/evaluation.md) · [Demo Script](docs/video/RAKSHAK_DEMO_SCRIPT.md) · [Transformation Audit](docs/RAKSHAK_TRANSFORMATION_AUDIT.md)

</div>

> **Paytm Rakshak** is an AI-powered UPI fraud prevention and investigation platform that detects suspicious payment behaviour, explains financial risks in understandable language, helps users make safer payment decisions, and supports structured fraud investigation.  
> **Non-Affiliation Notice:** Paytm Rakshak uses synthetic Indian UPI data and Paytm-inspired branding strictly as an independent hackathon prototype. **It has no official Paytm ownership, affiliation, endorsement, or live NPCI/bank API integration.**

---

## Table of Contents

1. [Problem Statement](#1-problem-statement)
2. [Proposed Solution](#2-proposed-solution)
3. [Key Features](#3-key-features)
4. [How the AI Works](#4-how-the-ai-works)
5. [System Architecture](#5-system-architecture)
6. [Technology Stack](#6-technology-stack)
7. [Screenshots](#7-screenshots)
8. [Demo Video & Walkthrough Script](#8-demo-video--walkthrough-script)
9. [Installation & Setup](#9-installation--setup)
10. [Environment Variables](#10-environment-variables)
11. [API Documentation](#11-api-documentation)
12. [Testing Instructions](#12-testing-instructions)
13. [Synthetic Evaluation Results](#13-synthetic-evaluation-results)
14. [Limitations](#14-limitations)
15. [Responsible AI, Safety & Privacy](#15-responsible-ai-safety--privacy)
16. [Project Lineage, Team & Hackathon Attribution](#16-project-lineage-team--hackathon-attribution)

---

## 1. Problem Statement

Real-time push-payment fraud across Indian UPI disproportionately targets everyday users through social engineering and urgent deception:
- **Fake UPI payment screenshots** claiming an accidental over-payment and pressuring victims for immediate refunds.
- **Suspicious or malicious QR codes** and **fraudulent incoming UPI Collect requests** tricking users into approving debits by entering their UPI PIN.
- **Fake customer support / KYC / account-suspension impersonation** and **wrong-transfer refund** or **prize-fee scams**.
- **Account takeover (ATO)** via SIM swaps and PIN resets, as well as **money-mule forwarding chains** and **structured split payouts** under `₹25,000`.

Once an authorized UPI transfer settles and moves through mule hops, recovery is uncertain. At the same time, human analysts investigating alerts often lack linked entity context across VPAs, phones, URLs, QR identifiers, and historical incidents.

---

## 2. Proposed Solution

**Paytm Rakshak** operates at the critical **pre-payment moment** and connects straight through to investigation and post-fraud guidance:

| Stage | How Paytm Rakshak Responds |
|---|---|
| **Pre-Payment Check (`ALLOW` / `WARN` / `HOLD`)** | Scores every transaction pre-authorization across 6 detectors, interrupts high-risk patterns before authorization, recommends safer action, enforces a 20 s cooling-off delay on `WARN`, and lets users cancel or appeal. |
| **Clear Explanations (Hindi & English)** | Renders only factually true risk drivers in natural Devanagari **Hindi** (`hi`, default) and **English** (`en`), backed by optional `hi-IN` SpeechSynthesis audio warnings and written fallback. |
| **Multi-Entity Investigation Graph** | Maps connections across synthetic UPI IDs, phones, URLs, QR codes, beneficiary wallets, incidents, and campaigns as **investigative signals (never proof)**. |
| **Evidence-Grounded Copilot** | Answers investigator questions (*Why flagged? Which indicators? Related incidents? Available evidence? Next steps?*) cited against SOP-01 through SOP-07 with numeric grounding guards and deterministic fallbacks. |
| **Post-Fraud Response Assistant** | Guides affected users through organizing chronological timelines and official reporting checklists (`1930`, `cybercrime.gov.in`, bank dispute) while strictly refusing OTP/UPI PIN inputs and making no false recovery guarantees. |

---

## 3. Key Features

| Area | Implemented Capabilities |
|---|---|
| **Pre-Payment Safety Assistant (`/customer`)** | Interactive UPI payment simulator covering 2 safe `ALLOW` baselines + 10 Indian UPI scam archetypes (`fake_upi_screenshot`, `suspicious_qr`, `upi_collect_scam`, `fake_support_impersonation`, `refund_scam`, `prize_scam`, `suspicious_vpa`, `account_takeover`, `on_call_scam`, `agent_cashout` & `structuring`). |
| **Bilingual Localization & Voice** | Natural Devanagari Hindi (`hi`) & English (`en`) UI/reason codes (`backend/app/i18n/messages.yaml`), Hindi default toggle, and browser SpeechSynthesis caution with explicit written fallback (`customer_bangla_default` replaced by `customer_hindi_default`). |
| **UPI Scam Relationship Graph (`/graph`)** | Multi-entity explorer (`backend/app/graph/upi_graph.py`) connecting wallets, VPAs, synthetic phones, URLs, QR IDs, incidents, and campaigns with edge confidence scores and investigative-only disclaimers. |
| **Analyst Console (`/analyst`, `/analyst/cases/[id]`)** | Risk-ranked queue with appeal SLA prioritization, IST timestamps, `₹ INR` amounts, bilingual reasons, TreeSHAP feature contributions, audit log, and human review (`fraud` / `legit` release / `unsure`). |
| **AI Fraud Investigation Copilot (`/chat`, `/copilot`, Case Detail)** | BM25 retrieval over `SOP-01`–`SOP-07`, Gemini/Claude JSON-schema gateway with circuit breaker + `numbers_grounded` verification, plus deterministic evidence-backed Q&A and template fallbacks. |
| **Post-Fraud Response Assistant (`/response`)** | Stateless guided wizard generating copyable chronological incident summaries, evidence checklists, and official `1930` / `cybercrime.gov.in` guidance while rejecting OTP/UPI PIN/CVV/password inputs (`HTTP 422`). |
| **Impact, Fairness & Admin (`/dashboard`, `/study`, `/admin`)** | Lift comparisons, simulated ROI & cost-sensitivity, segment fairness audits across Indian regions & personas, live PSI drift detection, Hindi 3-arm WARN user study tool, and password-gated hot-reloadable YAML policy + model registry. |

---

## 4. How the AI Works

1. **Zero Train/Serve Skew (`FeatureEngine`):** One stateful point-in-time feature engine computes historical sender/recipient velocity, device age, SIM-swap recency, geo-cell jumps, inflow-to-outflow ratios, and 14-day graph snapshot features (Louvain communities + PageRank).
2. **Six Plug-In Detectors (`backend/config/detectors.yaml`):**
   - `rules` — Hot-reloaded YAML guardrails (ATO combo, recent PIN reset, structuring, on-call transfer, wrong-transfer refund).
   - `anomaly` — Compiled Isolation Forest (`anomaly_score`).
   - `lgbm` — Platt-calibrated LightGBM classifier trained on 46 behavioral & graph features.
   - `graph` — Merchant-aware community fan-in & rapid forwarding risk.
   - `agent_cashout` — Payout-point surge & fresh-inflow draining detector.
   - `upi_scam` — Indian UPI vector detector checking `payment_rail`, fake screenshot claim, unverified QR, incoming collect scam, fake support impersonation, suspicious VPA tokens, and phishing URLs (stored in `NON_MODEL_FEATURES` so core ML compatibility stays intact).
3. **Policy & Grounding Guardrails:** Sandboxed AST policy expressions assign `ALLOW` / `WARN` / `HOLD` without relying on the LLM. Only verified `CONDITIONS` emit reason codes. Copilot outputs validate every number (`numbers_grounded`) and citation against case JSON and retrieved SOP chunks.

---

## 5. System Architecture

```mermaid
flowchart LR
    A["UPI Client / Simulator"] -->|"POST /api/v1/score"| B["FastAPI API"]
    B --> C["Point-in-Time Feature Engine<br/>(Behavioral + Graph + UPI Rail)"]
    C --> D{"Detector Registry<br/>detectors.yaml"}
    D --> D1["Rules (rules.yaml)"]
    D --> D2["Isolation Forest"]
    D --> D3["LightGBM + Platt"]
    D --> D4["Mule Graph Risk"]
    D --> D5["Agent Payout Risk"]
    D --> D6["UPI Scam Detector<br/>(QR / Collect / VPA / Support)"]
    D1 & D2 & D3 & D4 & D5 & D6 --> E["Sandboxed YAML Policy Engine<br/>(policy.yaml, hot-reload)"]
    E --> F["Factual SHAP + Rule Reasons<br/>(Hindi hi / English en)"]
    F --> G{"Decision"}
    G -->|ALLOW| H1["Confirm Sent"]
    G -->|WARN| H2["Hindi Warning + Voice + 20s Cool-off"]
    G -->|HOLD| H3["Paused Pending Human Review"]
    E --> I[("Alerts, Audit & Edges<br/>SQLite / Postgres + Redis")]
    I --> J["Analyst Console & Cases"]
    I --> K["UPI Scam Relationship Graph<br/>(/graph/upi)"]
    J --> L["Grounded AI Copilot & SOPs<br/>(SOP-01..SOP-07 + Fallback)"]
    A --> M["Post-Fraud Response Assistant<br/>(Stateless, No Credentials)"]
```

---

## 6. Technology Stack

| Layer | Technologies |
|---|---|
| **Backend API** | Python 3.12, FastAPI 0.115, Pydantic v2, SQLAlchemy 2, Alembic, PyJWT, PyYAML, Uvicorn |
| **ML & Graph** | LightGBM 4.7, scikit-learn (Isolation Forest, Logistic Regression), NetworkX (Louvain, PageRank), NumPy, pandas, PyArrow, joblib |
| **GenAI & RAG** | Gemini Interactions API / Anthropic Claude gateway (optional, stateless) with BM25 SOP retrieval & deterministic fallbacks |
| **Frontend** | Next.js 16 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS 4, Recharts 3, d3-force |
| **Storage & Ops** | SQLite WAL (default) or PostgreSQL 16, optional Redis 7 shared online store, Prometheus `/metrics`, Grafana dashboards, Caddy HTTPS |
| **Testing & A11y** | pytest, httpx, fakeredis, Playwright, `@axe-core/playwright` (WCAG 2.1 AA), ESLint, `tsc` |

---

## 7. Screenshots

All screenshots below were captured directly from the live adapted **Paytm Rakshak** frontend & API (`docs/screenshots/`):

| Screen | Screenshot |
|---|---|
| **Landing & Overview** — Paytm-inspired fintech design, Priya's Mumbai UPI story in Hindi, and held-out synthetic model metrics | ![Overview](docs/screenshots/01-home.png) |
| **Pre-Payment Safety Assistant (`ALLOW`)** — Normal family UPI transfer verified with zero friction | ![Customer Allow](docs/screenshots/02-customer-scenario.png) |
| **Fraud Warning & `HOLD` Interrupt** — Account takeover & UPI scams explained in natural Devanagari Hindi across all 10 attack patterns | ![Customer Hold](docs/screenshots/03-customer-hold.png) |
| **AI Signal Inspector** — Exact request payload, flagged device/city changes, detector bars, and verified policy rule | ![What AI Saw](docs/screenshots/04-customer-ai-tab.png) |
| **UPI Scam Relationship Graph** — Multi-entity graph across wallets, UPI IDs, URLs, QRs, incidents, and scam campaigns with non-proof notice | ![Scam Graph](docs/screenshots/10-scam-graph.png) |
| **Analyst Alert Queue** — Risk-ranked UPI alerts with appeal prioritization and IST timestamps | ![Analyst Queue](docs/screenshots/05-analyst-queue.png) |
| **Case Detail & Copilot Q&A** — Bilingual Hindi/English reasons, SHAP drivers, relationship graph, and SOP-grounded investigation copilot | ![Case Detail](docs/screenshots/06-case.png) |
| **Post-Fraud Response Assistant** — Chronological summary, 1930/`cybercrime.gov.in` guide, strict credential block, and non-guarantee notice | ![Post-Fraud Help Desk](docs/screenshots/11-post-fraud-help.png) |
| **Model Quality, Impact & Fairness** — PR-AUC lift, scenario recall, synthetic ₹ INR loss range, PSI drift, and fairness breakdown | ![Impact Dashboard](docs/screenshots/07-impact.png) |
| **Admin Policy & Model Registry** — Read-only view until `ADMIN_PASSWORD` is entered; live `policy.yaml` validation & hot reload | ![Admin](docs/screenshots/08-admin-readonly.png) |
| **Mobile Responsive View** — Fake UPI payment screenshot check formatted cleanly without horizontal overflow (`412×915`) | ![Mobile](docs/screenshots/09-mobile-customer.png) |

---

## 8. Demo Video & Walkthrough Script

- **Paytm Rakshak Demo Script (Current Build):** [docs/video/RAKSHAK_DEMO_SCRIPT.md](docs/video/RAKSHAK_DEMO_SCRIPT.md) outlines a 5-minute walkthrough covering every adapted Indian UPI screen, Hindi voice warning, Relationship Graph, Case Investigation Copilot, and Post-Fraud Response Assistant.
- **Historical Original-Project Demo Video:** [docs/video/Shurokkha_Demo.mp4](docs/video/Shurokkha_Demo.mp4) ([original script](docs/video/DEMO_SCRIPT.md)) is preserved accurately as **historical original-project evidence** showing the pre-adaptation Shurokkha (Bangla / MFS) prototype. *(No new live video recording was generated for the Paytm Rakshak transformation.)*

---

## 9. Installation & Setup

### Local Development (Verified)
```bash
# 1. Backend
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env                    # optional (works out of the box with SQLite & fallbacks)
python -m pipelines.run_all             # generates Indian UPI synthetic data & trains lgbm model
uvicorn app.main:app --port 8000        # API at http://localhost:8000/docs

# 2. Frontend (separate terminal)
cd frontend
npm ci
cp .env.example .env.local              # sets NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev                             # Web UI at http://localhost:3000
```

### Container Stack
```bash
docker compose up --build               # Web :3000, API :8000, Postgres, Redis
docker compose --profile monitoring up --build   # Adds Prometheus :9090 & Grafana :3001
```
*(Note: Docker Engine is not required for local venv/Node execution and was not run locally in this session.)*

---

## 10. Environment Variables

See [backend/.env.example](backend/.env.example), [frontend/.env.example](frontend/.env.example), and [deploy/.env.example](deploy/.env.example).

| Variable | Default / Example | Purpose |
|---|---|---|
| `DATABASE_URL` | Empty → `sqlite:///backend/data/rakshak.db` | Database connection (`postgresql://...` in Compose/prod) |
| `REDIS_URL` | Empty (memory fallback) | Shared wallet state, rate limits, drift & multi-worker metrics |
| `LLM_PROVIDER` | `auto` (`gemini`, `anthropic`, `none`) | Optional LLM backend; `none` uses deterministic grounded templates |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Unset / `gemini-3.8-flash` | Server-side only; never place in `NEXT_PUBLIC_*` |
| `ANTHROPIC_API_KEY` / `LLM_MODEL` | Unset / `claude-opus-5-5` | Optional alternate LLM provider |
| `JWT_SECRET` | Dev fallback (replace in prod) | Signs role tokens (`customer`, `analyst`, `admin`) |
| `DEMO_PASSWORD` | `demo123` | Public demo sign-in for `customer` and `analyst` |
| `ADMIN_PASSWORD` | Unset | Required for admin mutations in `ENVIRONMENT=production`; never shipped to browser |
| `ACTIVE_MODEL` | Empty (uses `models/registry/ACTIVE`) | Pin specific version; gracefully falls back to `ACTIVE` if missing |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Frontend API base URL |

---

## 11. API Documentation

Interactive Swagger UI is served at `/docs` (`/openapi.json`). Key endpoints:

| Method & Endpoint | Role | Summary |
|---|---|---|
| `POST /api/v1/score` | `customer`, `analyst` | Pre-payment risk scoring across 6 detectors (`Idempotency-Key` supported) returning `ALLOW`/`WARN`/`HOLD` and bilingual `en`/`hi` explanations |
| `POST /api/v1/transactions/{tx_id}/confirm` | `customer` | Records `sent` or `cancelled`; updates online history & scams averted |
| `POST /api/v1/transactions/{tx_id}/appeal` | `customer` | Appeals a flagged payment into priority analyst queue |
| `GET /api/v1/simulator/customers`, `/scenarios`, `POST /scenarios/run` | `customer` | Synthetic Indian profiles and all 13 runnable UPI test flows |
| `GET /api/v1/graph/upi`, `GET /api/v1/graph/upi/{entity_id}` | `analyst` | Multi-entity UPI Scam Relationship Graph (VPAs, phones, URLs, QRs, incidents, campaigns) + non-proof disclaimer |
| `GET /api/v1/alerts`, `GET /api/v1/cases/{id}`, `POST /cases/{id}/feedback` | `analyst` | Queue investigation, SHAP drivers, audit trail, HOLD release / labelling |
| `POST /api/v1/copilot/case-summary/{id}`, `/copilot/ask`, `/copilot/chat` | `analyst` (`chat`: both) | Grounded investigation narratives, SOP lookup, and case Q&A |
| `GET /api/v1/response/guide`, `POST /api/v1/response/guide` | `customer`, `analyst` | Guided Post-Fraud Response Assistant (rejects credentials with `422`, stateless) |
| `GET /api/v1/metrics/impact`, `/metrics/drift`, `/study/*`, `/admin/*` | Role-gated | Impact dashboard, PSI drift, Hindi WARN user study, live YAML policy & model activation |

---

## 12. Testing Instructions

```bash
# Backend unit, API, Hindi i18n, 10 UPI scenarios, graph, copilot grounding, response security (83 tests)
cd backend && .venv/bin/python -m pytest -v

# Frontend TypeScript check, ESLint, and production Next.js build
cd frontend && npm run typecheck && npm run lint && npm run build

# End-to-end Chromium + mobile + WCAG 2.1 AA accessibility tests (26 tests)
cd frontend && npx playwright install chromium
E2E_PYTHON=../backend/.venv/bin/python npm run test:e2e
```
Note: If local port `8000` is occupied on a developer machine, pass `E2E_API_PORT=8011 E2E_WEB_PORT=3011` cleanly.

---

## 13. Synthetic Evaluation Results

Results measured directly on the adapted Indian synthetic dataset (`seed=42`, `183,438` tx, `2,171` fraud `1.18%`, held-out test window = last `10` days / `22,151` tx, model **`lgbm-20261218-115609`**):

| Configuration | PR-AUC | Recall @ 1% FPR | Expected Daily Cost (₹, simulated) |
|---|---|---|---|
| Rules only | 0.181 | 17.7% | ₹39,337 |
| Logistic regression | 0.8001 | 77.3% | — |
| LightGBM only (no graph/anomaly) | 0.942 | 92.9% | ₹12,533 |
| + Isolation Forest | 0.943 | 92.9% | ₹12,556 |
| + Graph features | 0.986 | 97.6% | ₹9,629 |
| **Full Paytm Rakshak (policy over all signals)** | **0.978** (`lgbm_full` **0.9877**) | **96.7%** (`lgbm_full` **97.9%**) | **₹8,828** |

- **Policy test operating stats:** Precision **92.5%** (`0.9254`), Recall **94.0%** (`0.9398`), Legitimate FPR **0.204%** (`0.00204`), HOLD precision **99.4%** (`0.9944`), Victim loss value flagged **95.8%** (`₹6,76,200` of `₹7,05,600`), simulated prevented **₹6,64,000** (at assumed 60% warning cancel rate).
- **Harder overlapping dataset (`evaluation.py §7`):** `PR-AUC 0.971`, `recall @ 1% FPR 96.4%`, full-system precision `89.7%`, recall `88.6%`, FPR `0.28%`.
- **Full evidence & robustness reports:** [docs/reports/evaluation.md](docs/reports/evaluation.md), [docs/reports/robustness.md](docs/reports/robustness.md), [docs/reports/graph_benchmark.md](docs/reports/graph_benchmark.md), [docs/reports/fairness.md](docs/reports/fairness.md).
- **Historical baseline scaling report (pre-adaptation Shurokkha build):** Multi-worker Docker load tests (up to 800 concurrent users) and baseline pre-transformation evaluation snapshots are preserved separately in [docs/reports/load_test.md](docs/reports/load_test.md), [docs/reports/shurokkha_baseline_evaluation.md](docs/reports/shurokkha_baseline_evaluation.md), and [docs/reports/shurokkha_baseline_robustness.md](docs/reports/shurokkha_baseline_robustness.md).

---

## 14. Limitations

- **Synthetic Data & Attack Fidelity:** All customer accounts, UPI handles, QR IDs, URLs, and transactions are synthetic; synthetic separation yields cleaner precision/recall than real adversarial traffic.
- **Zero Live Payment Integration:** Paytm Rakshak does not access live NPCI switches, bank ledgers, or Paytm production telemetry.
- **Human User Study Status:** The randomized Hindi WARN study (`/study`) is fully implemented and tested end-to-end, but no real-world participant sample has been run yet (`warn_heeded = 60%` remains an explicit assumption).
- **Batch Graph Refresh & Retrieval:** The Louvain/PageRank snapshot refreshes on a configurable background interval (`10` min default) while BM25 lexical matching drives SOP retrieval rather than dense vector embeddings.
- **Merchant Segment Fairness:** Synthetic `"shopkeeper"` personas exhibit elevated FPR (`1.06%`), requiring validation before enabling the shadow-logged `merchant_sender` policy override.

---

## 15. Responsible AI, Safety & Privacy

- **Human Supervision:** No autonomous permanent account suspension; high-risk `HOLD` transactions await human review and support customer appeals.
- **Strict Non-Credential Architecture:** Zero UI or API endpoint asks for or stores OTPs, UPI PINs, MPINs, CVVs, passwords, or recovery codes. `POST /api/v1/response/guide` validates inputs to block accidental credential entry (`HTTP 422`) and stores no incident forms in the database.
- **No False Guarantees:** Post-fraud workflows clearly inform users that reporting (`1930`, `cybercrime.gov.in`, bank disputes) cannot guarantee money reversal.
- **Investigative-Only Graph Signals:** Graph links highlight shared indicators for triage and explicitly warn against treating connectivity as proof of collusion or ownership.
- **Prompt & Output Guardrails:** LLM prompts carry pseudonymous IDs, isolate untrusted data, validate numeric consistency (`numbers_grounded`), and degrade cleanly to deterministic templates.

---

## 16. Project Lineage, Team & Hackathon Attribution

- **Current Hackathon Adaptation:** **Paytm Rakshak** — Paytm Hackathon Project (Independent Prototype). *(Event dates, awards, and unverified team claims are intentionally omitted.)*
- **Original Baseline Architecture:** Adapted from **Shurokkha (সুরক্ষা)**, built by **Team TwinLogic** for AI DEV FEST 2026 (DIU CPC × upay AI Hackathon, original repository: `https://github.com/mohammadyaksafu/DIU_Hackathon_final`). Complete phase-by-phase lineage and change inventory are documented in [docs/RAKSHAK_TRANSFORMATION_AUDIT.md](docs/RAKSHAK_TRANSFORMATION_AUDIT.md).
