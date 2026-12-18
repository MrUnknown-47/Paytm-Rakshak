# Paytm Rakshak Transformation Audit

**Audit Date:** 2026-12-18  
**Repository Audited:** Local snapshot of `mohammadyaksafu/DIU_Hackathon_final` (`DIU_Hackathon_final-main`)  
**Target Transformation:** **Paytm Rakshak — AI-Powered UPI Fraud Prevention & Investigation Platform**  
**Purpose:** Complete pre-modification technical, documentation, localization, media, and risk audit prior to adapting the original **Shurokkha (সুরক্ষা)** prototype into **Paytm Rakshak**.

> **Audit Integrity Note:** Every architecture detail, file path, metric, screenshot observation, and implementation status below is directly verified from the repository files, reports, images, PDFs, DOCX, and demo video inspected in this workspace. Original project experimental results and development history are documented separately from the planned Paytm Rakshak adaptation and are never relabeled as production Paytm results.

---

## 1. Existing Project Architecture

Shurokkha is a full-stack real-time MFS (Mobile Financial Services) fraud scoring, scam interruption, and analyst investigation prototype built around a three-path architecture:

- **Hot Path (Synchronous scoring, ~5 ms server-side on synthetic workload):**
  - `POST /api/v1/score` (`backend/app/api/v1/score.py` → `backend/app/services/scoring.py`)
  - Validates request via Pydantic (`ScoreRequest`), enforces idempotency (`Idempotency-Key` header or `tx_id` under Redis/in-memory lock), builds 46+ features via a unified stateful `FeatureEngine` (`backend/app/features/engine.py`, `backend/app/features/registry.py`), runs 5 pluggable detectors (`backend/config/detectors.yaml`: `rules`, `anomaly`, `lgbm`, `graph`, `agent_cashout`), evaluates hot-reloadable YAML tiers and segment overrides (`backend/app/policy/engine.py`, `backend/config/policy.yaml`) using a restricted AST expression evaluator (`backend/app/policy/expr.py`), computes lazy exact TreeSHAP explanations + factually guarded reason codes (`backend/app/explain/reason_codes.py`) for `WARN`/`HOLD` decisions, renders bilingual `en`/`bn` messages (`backend/app/i18n/messages.yaml`), and persists `ScoredTransaction`, `Alert`, `AuditLog`, and `IdempotencyRecord`.
  - `POST /api/v1/transactions/{tx_id}/confirm` transitions `PENDING → SENT | CANCELLED` via optimistic conditional update (`_transition`). Only `sent` transactions update online feature and graph state (`ingest_committed`), preventing cancelled scams from polluting history.
- **Warm Path (Async-capable GenAI investigation):**
  - `POST /api/v1/copilot/case-summary/{alert_id}`, `POST /api/v1/copilot/ask`, `POST /api/v1/copilot/chat` (`backend/app/api/v1/cases.py`, `backend/app/genai/copilot.py`).
  - `LLMGateway` (`backend/app/genai/llm_gateway.py`) supports `gemini` (Interactions API `/v1beta/interactions`, `store=False`), `anthropic`, or `none`, protected by a 3-failure / 60 s `CircuitBreaker`, `BM25Retriever` over `backend/knowledge/sop/*.md` (`backend/app/genai/rag.py`), `<untrusted_data>` prompt fencing, numeric grounding verification (`numbers_grounded`), evidence-hash narrative caching (`Narrative` table), and deterministic template/retrieval fallbacks.
- **Cold Path (Background & Offline ML Pipelines):**
  - Background thread (`AppState.start_background`) refreshes 14-day sliding-window Louvain + PageRank graph snapshots (`backend/app/graph/store.py`, `backend/app/graph/snapshot.py`) every `GRAPH_REFRESH_SECONDS` (default 600 s).
  - Offline pipelines (`backend/pipelines/`): `generate_data.py` (seeded synthetic MFS data), `build_features.py` (point-in-time feature replay), `train.py` (Isolation Forest + Logistic Regression baseline + Platt-calibrated LightGBM + registry + `seed_alerts.json`), `evaluation.py` (ablation, LOFO, shift, adversarial rounds, leakage, hard data, fairness, calibration), `robustness.py`, `graph_benchmark.py`, and `genai_eval.py`.
- **Storage, Scaling & Ops:**
  - SQLite WAL (`backend/data/shurokkha.db`) by default or PostgreSQL (`DATABASE_URL`), managed by Alembic migrations `0001`–`0003` (`backend/migrations/versions/`).
  - Optional Redis (`REDIS_URL`, `FEATURE_STORE=auto|memory|redis`) shares per-wallet state (`RedisWalletStore`), live graph edges (`SharedEdges`), per-IP rate limiting (`RateLimitMiddleware`), PSI drift windows (`app/services/drift.py`), and multi-worker Prometheus snapshots (`app/core/metrics.py`).
  - Frontend: Next.js 16 App Router, React 19, Tailwind CSS 4, Recharts 3, `d3-force`, Playwright + `@axe-core/playwright`.
  - Deployment: Docker Compose (`docker-compose.yml`, `deploy/docker-compose.prod.yml`), Caddy HTTPS reverse proxy (`deploy/Caddyfile`), Prometheus + Grafana (`deploy/monitoring/`), GitHub Actions CI (`.github/workflows/ci.yml`).

---

## 2. Existing Features and Implementation Status

| Feature | Location(s) | Status | Notes / Observed Reality |
|---|---|---|---|
| **F1** Real-time risk scoring API (`POST /api/v1/score`, batch JSON/CSV) | `app/api/v1/score.py`, `app/services/scoring.py` | **Implemented & tested** | Idempotency, rate limit, latency budget, optimistic `confirm`. |
| **F2** Hybrid decision engine (`ALLOW` / `WARN` / `HOLD` + `shadow`/`warn`/`enforce` modes) | `app/policy/engine.py`, `app/policy/expr.py`, `config/policy.yaml`, `config/rules.yaml` | **Implemented & tested** | Sandboxed AST evaluator, mtime hot reload, fail-safe `on_scoring_error`. |
| **F3** Verified SHAP reason codes (`en` / `bn`) | `app/explain/reason_codes.py`, `app/i18n/messages.yaml` | **Implemented & tested** | 22 reason codes; factual `CONDITIONS` guard prevents false reasons. |
| **F4** Customer wallet simulator + pre-transaction scam interrupt | `app/api/v1/simulator.py`, `frontend/app/customer/page.tsx` | **Implemented & tested** | 8 demo scenarios (`normal_contact`, `merchant_payment`, `prize_scam`, `refund_scam`, `account_takeover`, `structuring`, `on_call_scam`, `agent_cashout`); 20 s cool-off on `WARN`; Bangla TTS (`bn-BD`) via Web Speech API; `What the AI saw` & `Learn` tabs. |
| **F5** Analyst console (ranked queue, case view, feedback loop) | `app/api/v1/cases.py`, `frontend/app/analyst/` | **Implemented & tested** | Filters, appeals pinned to top, `fraud`/`legit`/`unsure` feedback auto-releases `HOLD`. |
| **F6** Money-mule network view (Louvain + PageRank + `d3-force`) | `app/graph/snapshot.py`, `app/graph/store.py`, `frontend/components/NetworkGraph.tsx` | **Implemented & tested** | Covers wallet-to-wallet/agent cash-out topology; does **not yet** model UPI IDs, phones, URLs, QR IDs, or scam campaign nodes. |
| **F7** AI investigation copilot, SOP RAG Q&A, floating chat | `app/genai/copilot.py`, `app/genai/rag.py`, `frontend/app/copilot/`, `frontend/app/chat/`, `frontend/components/ChatLauncher.tsx` | **Implemented & tested** | Works with Gemini/Anthropic or deterministic fallback; `genai_eval.md` shows all 20 evaluated alerts used `template` fallback when run locally. |
| **F8** Impact, lift, drift & fairness dashboard | `app/api/v1/insights.py`, `app/services/drift.py`, `frontend/app/dashboard/page.tsx` | **Implemented & tested** | Note: `07-impact.png` shows Recharts horizontal bars rendered nearly flat (likely animation timing during capture), though in video `Shurokkha_Demo.mp4` at 4:28 they render fully. |
| **F9** Synthetic data generator (6 fraud families, 7 personas) | `pipelines/generate_data.py` | **Implemented** | Bangladesh-specific (`Asia/Dhaka`, 8 divisions, BDT `৳`, Bangladeshi names, upay-style MFS types, `25,000 BDT` cash-out limit). |
| **F10** Agent cash-out detector | `app/detectors/agent_cashout.py` | **Implemented & tested** | Flags fresh inflow drained at an agent + agent first-time customer velocity. |
| **F11** Customer appeal flow (15-min SLA) | `POST /api/v1/transactions/{tx_id}/appeal`, `frontend/app/customer/page.tsx` | **Implemented & tested** | Jumps queue to `INVESTIGATING`. |
| **F12** WARN user study tool (`/study`) | `app/api/v1/study.py`, `frontend/app/study/page.tsx` | **Built, awaiting data** | 3-arm randomized study (`A`/`B`/`C`) in Bangla; 0 real participants run (`USER_STUDY.md`). |
| **F13** Live Admin policy & model registry UI | `app/api/v1/admin.py`, `frontend/app/admin/page.tsx` | **Implemented & tested** | Read-only without `ADMIN_PASSWORD`; never ships admin password to browser. |
| **F14** Evaluation, robustness, load, chaos & graph benchmarks | `pipelines/evaluation.py`, `pipelines/robustness.py`, `pipelines/graph_benchmark.py`, `tests/load/` | **Implemented (on synthetic MFS data)** | PaySim / Elliptic external checks explicitly marked **not done** (`JUDGE_RESPONSE.md`). Kafka ordering documented as production path, not deployed. |
| **Missing for Paytm Rakshak** | — | **Not yet implemented** | Indian UPI fraud scenarios (Fake UPI screenshot, suspicious QR, collect request, fake support, lottery/prize, wrong-transfer refund, suspicious VPA, ATO, social engineering, mule), UPI Scam Relationship Graph (UPI IDs/phones/URLs/QRs/incidents/campaigns), Pre-Payment Safety Assistant UX, Post-Fraud Response Assistant, Hindi (`hi` / `hi-IN`) localization & voice warnings, Paytm Rakshak fintech UI theme. |

---

## 3. Complete Documentation Inventory

### 3.1 Root & `docs/` Markdown, PDF, and DOCX Files

| File | Format | Original Purpose & Key Contents | Adaptation / Audit Notes |
|---|---|---|---|
| `README.md` | Markdown | Primary submission README for Shurokkha (AI DEV FEST 2026 Champion, live URL `165-99-219-251.sslip.io`, Team TwinLogic, architecture, env vars, synthetic metrics PR-AUC `0.992`). | **Rewrite/Update** for Paytm Rakshak hackathon submission; preserve historical note/attribution to original project separately. |
| `HACKATHON_MASTER_PLAN.md` | Markdown | 859-line original blueprint for AI DEV FEST 2026 (DIU CPC × upay). | **Historical archive** (add historical banner or keep as original-project plan; do not fabricate Paytm dates/rules). |
| `Shurokkha_100_Plan.md` | Markdown | Phase 1 judge score (~83/100) gap-closure plan for AI DEV FEST 2026. | **Historical archive** (preserve original context). |
| `DISCLOSURES.md` | Markdown | Rulebook 4.4/9.2 disclosures (Gemini/Claude, synthetic data, OSS libs). | **Update** for Paytm Rakshak (mention Indian synthetic generator, updated SOPs, Gemini/Claude optional, no official Paytm affiliation). |
| `DEPLOY_165.99.219.251.md` | Markdown | Specific VPS runbook for `165.99.219.251` (`shurokkha` repo/paths/DB). | **Update/Mark historical** VPS IP/repo notes while updating `rakshak` deployment steps or documenting legacy VPS URL honestly. |
| `AI_DEV_FEST_2026_AI_Hackathon_Rulebook.pdf` | PDF (5 pages) | Official rulebook for AI DEV FEST 2026 (Daffodil International University, 7 Oct 2026, Rule 6.2 README items, Rule 4.4 disclosures). | **Preserve untouched** as original hackathon artifact. |
| `AI_Hackathon_2026_DIU_CPC_x_upay_Student_Guideline_Official_docx.pdf` | PDF (11 pages) | Official DIU CPC × upay Student Guideline & Innovation Playbook (Tracks 01–07, "Good Project Test", Responsible AI, Evaluation rubric). | **Preserve untouched** as original hackathon artifact. |
| `docs/ABSTRACT.md` | Markdown | Shurokkha abstract & keywords (`upay`, Bangladesh, Bangla, PR-AUC 0.992). | **Update** for Paytm Rakshak while labeling original-dataset benchmark metrics accurately. |
| `docs/ARCHITECTURE.md` | Markdown | Detailed request lifecycle, hot/warm/cold paths, degradation ladder, multi-worker Redis design. | **Update** terminology (`upay`/Bangla/Dhaka → Paytm Rakshak/UPI/Hindi/IST) + document new UPI graph & response assistant modules. |
| `docs/DATA_ASSUMPTIONS.md` | Markdown | Datasheet for seed-42 synthetic data (`Asia/Dhaka`, 8 divisions, BDT, personas, S1–S6). | **Update** with Indian UPI personas/regions/INR assumptions while keeping original MFS dataset context clear where old evaluation reports apply. |
| `docs/DEPLOY_VPS.md` | Markdown | Generic VPS Docker + Caddy deployment guide (`~/shurokkha`, `pg_dump -U shurokkha`). | **Update** to `rakshak` service names/instructions. |
| `docs/EVIDENCE.md` | Markdown | Cited Bangladesh Bank / PRI MFS fraud statistics, control-point table, BDT cost function. | **Update** with clearly labeled/verified Indian UPI context or transparent synthetic assumptions (no fabricated Indian statistics without citations!) and preserve original MFS benchmark explanation clearly labeled. |
| `docs/EXTENDING.md` | Markdown | Fast-path extension guide (rules, features, detectors, i18n `bn`, simulator). | **Update** to `hi` / Paytm Rakshak examples. |
| `docs/GOVERNANCE.md` | Markdown | RBAC, audit, privacy, fairness (`merchant_sender` shadow override), drift, threat model. | **Update** regulatory context (Indian DPDP / RBI / NPCI UPI context as general alignment note without legal assertions) + update language/terminology. |
| `docs/INTEGRATION.md` | Markdown | REST integration contract (`/score`, `UPAY-...` sample payload, `bn` response). | **Update** to UPI PSP / Paytm Rakshak pre-payment safety integration contract (`hi`/`en` payload, UPI fields). |
| `docs/JUDGE_RESPONSE.md` | Markdown | Phase 1 → Phase 2 "You asked, we did" mapping for DIU/upay judges. | **Preserve** with clear historical label (original DIU CPC × upay Phase 2 response). |
| `docs/MODEL_CARD.md` | Markdown | Model card (`lgbm-20261001-061952`, 46 features, PR-AUC 0.992, fairness, 65+ plan). | **Update** model card for Paytm Rakshak / retrained model while preserving original MFS evaluation caveats & honest limitations. |
| `docs/PHASE1_TO_PHASE2.md` | Markdown | Bilingual (English + Bangla summary block) changelog from Phase 1 to Phase 2. | **Preserve** with historical note (replace/note Bangla summary block cleanly). |
| `docs/PROJECT_EVALUATION.md` | Markdown | Independent rubric evaluations (75 → 89 → 92 → ~95/100) for DIU hackathon. | **Preserve** as historical original-project evaluation artifact. |
| `docs/PROJECT_REPORT.md` | Markdown | Summary project report for Shurokkha (references `Shurokkha_Project_Report.docx`). | **Update** or replace with Paytm Rakshak report (preserving historical benchmark attribution). |
| `docs/PROJECT_TITLE.md` | Markdown | Title card for Shurokkha (AI DEV FEST 2026 Champion, Team TwinLogic). | **Update** to Paytm Rakshak — Paytm Hackathon Project (generic event name; no invented dates/awards). |
| `docs/Shurokkha_Project_Report.docx` | DOCX (266 non-empty paragraphs) | Formatted original submission report (contains `<team name>` / `<member names>` placeholders and older Phase 1b metrics `0.995` PR-AUC / `22,126` tx / single-worker limitation). | **Preserve** as historical original-project artifact (do not overwrite with fabricated metrics; document its outdated metrics in README/audit). |
| `docs/USER_STUDY.md` | Markdown | Protocol for 3-arm WARN user study in Bangla (`upay`, 0 participants run). | **Update** protocol for Hindi/English UPI WARN study (`Paytm Rakshak`, 0 participants run). |

### 3.2 `docs/reports/` and `backend/reports/` + Metric Consistency Findings

| Report File | Contents | Measured vs Simulated / Discrepancy Check |
|---|---|---|
| `docs/reports/evaluation.md` | Ablation, cost-optimal thresholds, LOFO, shift, adversarial rounds, leakage, hard data (`hard=True`), fairness, Platt calibration. | **Simulated** on original synthetic MFS dataset (22,125 test tx). Note: `ablation` PR-AUC `0.990` (Full) / `0.995` (+Graph) vs `backend/reports/metrics.json` `0.992`. |
| `docs/reports/genai_eval.md` | 20 alerts (10 HOLD, 10 WARN) groundedness evaluation. | **Important honesty check:** `summary source: template 20` — all 20 evaluated summaries came from the deterministic template fallback, NOT live Gemini output! |
| `docs/reports/graph_benchmark.md` | 1–14 day window & 1×–4× graph rebuild timings (`0.77 s` at 1×, `4.03 s` at 4×, `0.056 ms/tx` online). | **Measured** benchmark on synthetic MFS graph. Contains `## At upay scale`. |
| `docs/reports/load_test.md`, `bank_load_ramp.json`, `bank_load_soak.json` | 1/2/4-worker throughput (52→93→169 req/s), 800-user ramp, 5-min soak (69.3 tx/s, 0 errors), chaos kill test (0/2,177 lost). | **Measured** on 4-core laptop (2026-10-07). Text mentions `upay` and `Tk 1.72 trillion`. |
| `docs/reports/robustness.md` | LOSO, unseen ring (`100% -> 97%`), ECE `0.0026`, Brier `0.0021`. | **Simulated** on synthetic MFS dataset. |
| `backend/reports/metrics.json`, `backend/reports/fairness.md`, `backend/models/registry/ACTIVE` | Active model `lgbm-20261217-165501`, PR-AUC `0.992`, recall@1%FPR `0.9914`, precision `0.9242`, recall `0.9623`, FPR `0.00214`. | Matches `README.md` §12 numbers. Note that `Shurokkha_Project_Report.docx` and `docs/screenshots/01-home.png` & `07-impact.png` show an older run (`lgbm-20261001-061952`, PR-AUC `0.995`, FPR `0.24%`, `৳606,100`). |

---

## 4. Screenshot and Video Inventory

### 4.1 Screenshots (`docs/screenshots/`) — All 10 Inspected Visually

| File | Visible UI, Branding, Language & Issues Found | Usability for Paytm Rakshak README |
|---|---|---|
| `00-video-thumbnail.png` | Emerald/green gradient, `Shurokkha সুরক্ষা`, `AI Trust & Financial-Safety Copilot for upay`, `AI DEV FEST 2026 · DIU CPC × upay AI Hackathon`. | **Historical only** — replace/regenerate or label as historical original-project video thumbnail. |
| `01-home.png` | Green theme, `Shurokkha সুরক্ষা` logo, `What should upay do next?`, Rahima's story (`2,000 BDT fee`, Bangla Hold box), metrics `0.995` / `0.24%` / `৳606,100`, `guideline §12`. | **Outdated branding + Bangla + stale metrics** — replace with live Paytm Rakshak screenshot. |
| `02-customer-scenario.png` | `UPAY · SECURE DEMO WALLET`, Bangla wallet (`আপনার ওয়ালেট`, `Lipi Khatun · Garments worker`, `Sylhet`, `৳571`, `পাঠান`), Bangla scenario list. | **Outdated branding + Bangla** — replace with Paytm Rakshak Hindi/English UPI simulator screenshot. |
| `03-customer-hold.png` | Same green upay wallet showing red Bangla HOLD card (`আপনার নিরাপত্তার জন্য লেনদেনটি সাময়িকভাবে স্থগিত`). | **Outdated branding + Bangla** — replace with Paytm Rakshak HOLD warning screenshot. |
| `04-customer-ai-tab.png` | `What the AI saw` tab in Bangla, `৳4,600`, `CHA-07`, `SYL-09`, footer `Shurokkha prototype · AI DEV FEST 2026 · DIU CPC × upay hackathon`, HOLD card mentioning `upay সাপোর্টে`. | **Outdated branding + Bangla** — replace with updated screenshot. |
| `05-analyst-queue.png` | `ANALYST CONSOLE`, green theme, `৳6,500`, `TIME (DHAKA)`. | **Outdated branding & currency/timezone** — replace with updated screenshot. |
| `06-case.png` | `Case #760`, `৳4,600`, `Sylhet`, bilingual English + Bangla reasons, `Money-flow network around C90901`, SHAP drivers, footer with DIU/upay. | **Outdated branding + Bangla** — replace with updated Paytm Rakshak case + UPI scam graph screenshot. |
| `07-impact.png` | `Impact & model quality`, `৳606,100`, `division` (Barishal..Sylhet), `fcommerce_seller`, `garments_worker`. **Bug observed:** Recharts horizontal bar charts look blank/zero-width in the capture. | **Broken chart capture + old branding** — replace with updated Impact screenshot (and verify Recharts animation disabled/ready before capture). |
| `08-admin-readonly.png` | Green theme, `policy.yaml` comment `# Shurokkha decision policy`, `customer_bangla_default: true`. | **Outdated branding & config flag** — replace with updated screenshot. |
| `09-mobile-customer.png` | Mobile view (`UPAY · SECURE DEMO WALLET`, `Sadia Chowdhury`, `Dhaka`, `৳856`, Bangla UI). | **Outdated branding + Bangla** — replace with updated mobile responsive screenshot. |

### 4.2 Video & Caption Assets (`docs/video/`)

| File | Inspected Details | Adaptation Plan |
|---|---|---|
| `docs/video/Shurokkha_Demo.mp4` | 1920×1080, 5:54 (`354.1 s`), English synthetic voice-over + burned-in English subtitles. Shows green `Shurokkha সুরক্ষা` UI, `upay` wallet in Bangla, `gemini-2.5-flash-lite` live case summary & SOP copilot, `165-99-219-251.sslip.io` closing card. | Cannot be re-recorded/re-voiced cleanly in this environment without video production pipeline; **preserve file/link and label explicitly as historical original-project demo** (Phase 8). |
| `docs/video/Shurokkha_Demo.srt` | 55 subtitle cues matching the 5:54 original video. | Keep paired with `Shurokkha_Demo.mp4` as historical original-project subtitles. |
| `docs/video/DEMO_SCRIPT.md` | Original 5:54 narration script & timestamps. | **Update / add Paytm Rakshak Demo Script** (`docs/video/RAKSHAK_DEMO_SCRIPT.md` or update `DEMO_SCRIPT.md` with clear historical note for `Shurokkha_Demo.mp4`). |

---

## 5. Existing Bangla-Language Locations

All customer-facing Bangla (`\u0980-\u09FF`) and `bn` locale references found:

1. **Backend i18n & Explanation Engine:**
   - `backend/app/i18n/messages.yaml` — all 22 `reasons.<CODE>.bn` strings and `decisions.ALLOW/WARN/HOLD.title.bn` & `.body.bn`.
   - `backend/app/explain/reason_codes.py` — `_BN_DIGITS` translation (`০১২৩৪৫৬৭৮৯`), `render_reason(..., lang="bn")`, `customer_message()` emitting `{"en": ..., "bn": ...}`.
   - `backend/config/flags.yaml` — `customer_bangla_default: true`.
2. **Backend Simulator & User Study:**
   - `backend/app/api/v1/simulator.py` — `title_bn`, `story_bn`, `setup_bn` on all 8 scenarios.
   - `backend/app/api/v1/study.py` — `context_bn`, `reasons_bn`, `GENERIC_WARNING_BN`, `receiver` strings in Bangla.
   - `backend/app/api/v1/cases.py` — `reasons` array returns `{"code", "en", "bn"}`.
3. **Frontend UI & Types:**
   - `frontend/app/customer/page.tsx` — `type Lang = "bn" | "en"`, `speak()` using `bn-BD`, `EXPECTED_BN`, `TX_TYPE_BN`, `FIELD_BN`, `SAFETY_EXAMPLES`, `TABS`, Bangla wallet labels/warnings/appeal messages (~105 lines).
   - `frontend/app/study/page.tsx` — `context_bn`, `reasons_bn`, `generic_warning_bn`, Bangla consent/UI strings.
   - `frontend/app/analyst/cases/[id]/page.tsx` — renders `r.bn` (`lang="bn"`).
   - `frontend/app/page.tsx` — hero mockup Bangla title `একটু থামুন, এটি প্রতারণা হতে পারে` and copy mentioning "plain Bangla".
   - `frontend/components/Nav.tsx` — subtitle `সুরক্ষা · AI Trust Copilot`.
   - `frontend/app/globals.css` — font stack includes `"Noto Sans Bengali", "Hind Siliguri"` (should add `"Noto Sans Devanagari"` / `"Kohinoor Devanagari"` for crisp Hindi).
   - `frontend/lib/types.ts` — `customer_message`, `title_bn`, `story_bn`, `setup_bn`, `reasons: { code, en, bn }`.
4. **Tests:**
   - `backend/tests/test_units.py` (`test_bangla_rendering_uses_bangla_digits`)
   - `backend/tests/test_api.py` (`test_golden_fraud_is_intercepted` checks `msg["bn"]["reasons"]`)
   - `frontend/e2e/smoke.spec.ts` & `frontend/e2e/features.spec.ts` (assert Bangla text in regexes).
5. **Docs & Media:**
   - `README.md`, `docs/*.md`, `docs/PHASE1_TO_PHASE2.md` (has a Bangla summary paragraph), `docs/screenshots/*.png`, `docs/video/DEMO_SCRIPT.md`.

---

## 6. Existing Hackathon References

References to **AI DEV FEST 2026**, **DIU CPC × upay**, **Team TwinLogic**, **Track 01 / 03 / 06**, **Champion**, **Rulebook §**, **Guideline §**:
- Root files: `README.md`, `HACKATHON_MASTER_PLAN.md`, `Shurokkha_100_Plan.md`, `DISCLOSURES.md`, `AI_DEV_FEST_2026_AI_Hackathon_Rulebook.pdf`, `AI_Hackathon_2026_DIU_CPC_x_upay_Student_Guideline_Official_docx.pdf`.
- `docs/`: `PROJECT_TITLE.md`, `PROJECT_REPORT.md`, `PROJECT_EVALUATION.md`, `JUDGE_RESPONSE.md`, `DATA_ASSUMPTIONS.md`, `EVIDENCE.md`, `Shurokkha_Project_Report.docx`, `video/DEMO_SCRIPT.md`, `video/Shurokkha_Demo.srt`, `screenshots/00-video-thumbnail.png`.
- Frontend: `frontend/app/layout.tsx` footer (`Shurokkha prototype · AI DEV FEST 2026 · DIU CPC × upay hackathon`), `frontend/app/page.tsx` (`Track 01 Trust & Risk · Track 03 Financial independence`, `guideline §12`).
- Backend comments/docstrings: `app/policy/engine.py` (`guideline section 12`).

---

## 7. Existing Shurokkha / upay / Bangladesh-Specific References

1. **Product Name & Identifiers:**
   - User-visible: `Shurokkha`, `সুরক্ষা`, `upay`, `BDT`, `৳`, `Tk`, `Dhaka`, `Asia/Dhaka`, divisions (`Dhaka`, `Chattogram`, `Rajshahi`, `Khulna`, `Sylhet`, `Barishal`, `Rangpur`, `Mymensingh`), Bangladeshi personas/names (`Rahima`, `Lipi Khatun`, `Sadia Chowdhury`, `fcommerce_seller`, `garments_worker`, `remittance_receiver`), `UPAY-...` transaction examples, `CHA-07`, `SYL-09`, `25,000 BDT` cash-out limit.
   - Internal / infra identifiers: `shurokkha` in `docker-compose.yml` (Postgres user/DB), `deploy/docker-compose.prod.yml`, `deploy/deploy.sh`, `deploy/monitoring/`, `backend/app/core/config.py` (`shurokkha.db`), `backend/app/core/metrics.py` (`shurokkha_*` Prometheus prefix), `backend/app/core/cache.py` (`shurokkha:lock:*`), `backend/app/core/ratelimit.py` (`shurokkha:rl:*`), `backend/app/features/store.py` (`shurokkha:fs:*`), `backend/app/services/drift.py` (`shurokkha:drift:live`), `frontend/package.json` (`shurokkha-frontend`), `frontend/lib/api.ts` (`shurokkha.token.*`), `frontend/components/ChatExperience.tsx` (`shurokkha.ai-chat`).

---

## 8. Recommended Paytm Rakshak Adaptation Plan

1. **Branding & Visual Redesign (Phases 2 & 7):**
   - Brand: **Paytm Rakshak** (`Paytm Rakshak · AI UPI Shield`), tagline: *"Your AI-powered shield against digital payment fraud."*
   - Palette: Clean white fintech surfaces (`#FFFFFF` / `#F7FAFD`) paired with Paytm-inspired deep navy (`#002970`) and sky-blue (`#00BAF2`) accents, accessible contrast-checked status colors (`ALLOW` green, `WARN` amber, `HOLD` crimson), dark-mode compatible tokens, and Devanagari-ready typography (`Noto Sans Devanagari`, `Kohinoor Devanagari`, `Nirmala UI`).
   - Clear non-affiliation notice in UI, README, and disclosures: inspired prototype, not an official Paytm application or live integration.
2. **Hindi Localization (Phase 4):**
   - Primary Indian-language option: **Hindi (`hi`)** in natural Devanagari (`messages.yaml`, `reason_codes.py`, `simulator.py`, `study.py`, `frontend`), plus **English (`en`)**.
   - Remove Bangla (`bn`) from customer-facing language selector and UI. Keep API/DB technical identifiers intact; support `hi` cleanly (and determine clean backward-compatible handling if needed while ensuring `hi` and `en` are first-class in API responses and tests).
   - Hindi Web Speech API (`hi-IN`) voice warnings with graceful text fallback when `speechSynthesis` is absent or lacks a Hindi voice.
3. **Indian UPI Fraud Scenarios & Data Adaptation (Phase 5):**
   - Adapt currency formatting (`fmtINR` / `₹`), IST (`Asia/Kolkata`) timestamps, Indian cities/geo-cells (`DEL`, `MUM`, `BLR`, `HYD`, `LKO`, `JAI`, `PAT`, `PUN`), Indian synthetic names, synthetic UPI handles (`@okaxis`, `@paytm-demo`, `@ybl-demo`, etc. clearly marked synthetic), and UPI transaction limits (`₹1,00,000` / `₹25,000` structuring threshold as synthetic demo assumption).
   - Support all 10 required Indian UPI fraud scenarios in the simulator, rules/features/SOPs, and risk explanations (retaining the ML/rule/anomaly/graph core without breaking existing model quality):
     1. Fake UPI payment screenshot (`fake_upi_screenshot`)
     2. Suspicious QR code (`suspicious_qr`)
     3. Fraudulent UPI collect request (`upi_collect_scam`)
     4. Fake customer support impersonation (`fake_support_impersonation`)
     5. Wrong-transfer refund scam (`refund_scam`)
     6. Prize/lottery payment scam (`prize_scam`)
     7. Suspicious beneficiary or UPI ID (`suspicious_vpa`)
     8. Account takeover behaviour (`account_takeover`)
     9. Social-engineering payment request (`on_call_scam`)
     10. Money-mule transaction patterns (`agent_cashout` / `mule_network` + `structuring`)
4. **New Paytm Rakshak Capabilities (Phase 6):**
   - **A. UPI Scam Relationship Graph:** Extend `GraphStore` / API (`GET /api/v1/graph/wallet/{id}` + `GET /api/v1/graph/upi/{entity_id}` or enriched graph payload) and `NetworkGraph.tsx` to display multi-entity UPI investigation signals (UPI IDs / VPAs, synthetic phone indicators, phishing URLs, QR identifiers, beneficiary entities, user-reported incidents, and scam campaigns) with shared indicators, incident counts, risk indicators, relationship confidence, and explicit disclaimer: *"Investigative signal only — not proof of common ownership or criminal activity."*
   - **B. Pre-Payment Safety Assistant:** Enhanced step inside `/customer` before payment confirmation showing analyzed transaction signals, clear `ALLOW` / `WARN` / `HOLD` decision, plain-language Hindi/English reasons, safer next-step checklist, Hindi voice warning + text fallback, cool-off timer, and Cancel / Appeal controls.
   - **C. AI Fraud Investigation Copilot:** Adapted prompts, SOPs (`SOP-01`–`SOP-06` + UPI fraud/QR/collect SOPs), and quick-action prompts on case view and chat (`"Why was this payment flagged?"`, `"Which indicators contributed to the risk?"`, `"Are there related suspicious incidents?"`, `"What evidence is available?"`, `"What should an analyst investigate next?"`) strictly grounded in evidence JSON and SOP citations.
   - **D. Post-Fraud Response Assistant:** New guided flow (`/response` or `/incident-helper` linked from Nav & Customer app) that asks what happened, collects incident details (UPI ID, UTR/reference, amount, scam type, screenshot/QR/call context — **explicitly forbidding/never requesting OTP, UPI PIN, passwords, or recovery codes**), organizes evidence, generates a downloadable/copyable chronological incident summary, and provides safe next steps (official bank/PSP grievance channels, National Cyber Crime Portal `cybercrime.gov.in` / helpline `1930` as general guidance, explicit disclaimer that reversal/recovery cannot be guaranteed).

---

## 9. Risks and Potentially Breaking Changes

1. **API Contract & Test Compatibility:**
   - `ScoreResponse.customer_message` currently returns `{"en": ..., "bn": ...}`, `CaseDetail.reasons` has `{code, en, bn}`, and `Scenario` has `title_bn` / `story_bn` / `setup_bn`.
   - Changing `bn` → `hi` in `messages.yaml` and removing `bn` from customer language selection must keep `test_api.py`, `test_units.py`, and Playwright tests updated consistently. We should rename/update response keys cleanly to `hi` (and update all callers/tests in lockstep) while keeping ML feature names (`STREAM_FEATURES`, `GRAPH_FEATURES`, `model_feature_names()`), DB columns, and enum values (`ALLOW`, `WARN`, `HOLD`, `send_money`, `payment`, `cash_out`, etc.) untouched so the trained LightGBM bundle (`lgbm-20261217-165501`) continues to load and score identically without breaking model validity!
2. **Pre-Trained Model & Feature Compatibility:**
   - `backend/models/registry/lgbm-20261217-165501` was trained on the 46 `model_feature_names()` + `anomaly_score`. Do **not** alter `model_feature_names()` or silently overwrite the held-out metrics unless retrained cleanly; new UPI context attributes (e.g., `qr_unverified`, `collect_request`, `fake_screenshot_claim`, `suspicious_vpa`, `phishing_url_present`) should be implemented as **non-model features** (`NON_MODEL_FEATURES`) + deterministic rules/detector signals (`rules.yaml` or a dedicated UPI detector plugin), preserving the calibrated LightGBM model and its verified benchmark metrics!
3. **Database Schema & Alembic Tests:**
   - `test_migrations_build_the_same_schema_as_the_models` fails if `models.py` changes without a matching Alembic migration, and `test_migrations_adopt_a_database_created_before_alembic` asserts `version_num == "0003"`. If we add any table or keep Incident Assistant stateless/session-local or add a migration `0004`, we must update both Alembic and that test carefully.
4. **Secrets & Environment Safety:**
   - `backend/.env` exists locally with non-empty `DATABASE_URL`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, and `JWT_SECRET`. It is ignored by `.gitignore`. We must never read/print/commit its secret values, and all tests (`pytest`, Playwright) must override `LLM_PROVIDER=none` and use temp SQLite DBs as `conftest.py` and `playwright.config.ts` already do.
   - Note that `GEMINI_MODEL` defaults to `gemini-3.8-flash` in `config.py` and `.env.example` (keep env-configurable).
5. **Recharts Rendering in Headless Screenshots:**
   - `07-impact.png` captured zero-width bars because Recharts animates bars on mount. Setting `isAnimationActive={false}` on Recharts `<Bar>` or waiting for chart render ensures reliable screenshots and better accessibility/instant paint.
6. **Historical Evidence Honesty:**
   - Do not relabel `backend/reports/metrics.json` / `docs/reports/evaluation.md` (which were measured on the original synthetic MFS dataset) as real-world Paytm UPI production results. Always label them as synthetic benchmark metrics from the underlying risk engine.

---

## 10. Files Requiring Modification or Creation

### New Files Planned
- `docs/RAKSHAK_TRANSFORMATION_AUDIT.md` (this audit)
- `backend/app/detectors/upi_scam.py` (non-breaking UPI signal detector for QR/collect/fake-screenshot/impersonation/VPA indicators)
- `backend/knowledge/sop/SOP-07_upi_qr_collect_and_impersonation.md` (UPI-specific SOPs for RAG copilot)
- `frontend/app/response/page.tsx` (Post-Fraud Response Assistant screen)
- `backend/tests/test_rakshak.py` (Hindi localization, 10 UPI scenarios, graph relationships, post-fraud safety, grounding tests)
- `docs/video/RAKSHAK_DEMO_SCRIPT.md` (updated Paytm Rakshak demo script)
- Updated screenshots in `docs/screenshots/` captured from the running Paytm Rakshak app

### Modified Files Planned
- **Backend Core & Config:** `backend/app/main.py`, `backend/app/core/config.py`, `backend/app/core/cache.py`, `backend/app/core/metrics.py`, `backend/app/core/ratelimit.py`, `backend/app/features/store.py`, `backend/app/services/drift.py`, `backend/app/services/state.py`, `backend/app/services/scoring.py`, `backend/app/db/models.py`, `backend/config/policy.yaml`, `backend/config/rules.yaml`, `backend/config/detectors.yaml`, `backend/config/flags.yaml`, `backend/.env.example`.
- **Backend Localization, Features, Graph, GenAI, APIs:** `backend/app/i18n/messages.yaml`, `backend/app/explain/reason_codes.py`, `backend/app/features/engine.py`, `backend/app/features/registry.py`, `backend/app/graph/store.py`, `backend/app/genai/copilot.py`, `backend/app/genai/rag.py`, `backend/app/api/v1/simulator.py`, `backend/app/api/v1/cases.py`, `backend/app/api/v1/insights.py`, `backend/app/api/v1/study.py`, `backend/knowledge/sop/SOP-01..06*.md`.
- **Backend Tests:** `backend/tests/conftest.py`, `backend/tests/test_units.py`, `backend/tests/test_api.py`.
- **Frontend UI & E2E:** `frontend/package.json`, `frontend/app/globals.css`, `frontend/app/layout.tsx`, `frontend/app/icon.svg`, `frontend/app/page.tsx`, `frontend/components/Nav.tsx`, `frontend/components/ui.tsx`, `frontend/components/ChatExperience.tsx`, `frontend/components/ChatLauncher.tsx`, `frontend/components/NetworkGraph.tsx`, `frontend/lib/api.ts`, `frontend/lib/types.ts`, `frontend/app/customer/page.tsx`, `frontend/app/analyst/page.tsx`, `frontend/app/analyst/cases/[id]/page.tsx`, `frontend/app/dashboard/page.tsx`, `frontend/app/admin/page.tsx`, `frontend/app/study/page.tsx`, `frontend/app/chat/page.tsx`, `frontend/app/copilot/page.tsx`, `frontend/e2e/smoke.spec.ts`, `frontend/e2e/features.spec.ts`, `frontend/e2e/mobile.spec.ts`.
- **Deployment & Docs:** `docker-compose.yml`, `deploy/.env.example`, `deploy/Caddyfile`, `deploy/deploy.sh`, `deploy/docker-compose.prod.yml`, `deploy/monitoring/`, `README.md`, `DISCLOSURES.md`, `DEPLOY_165.99.219.251.md`, `docs/ABSTRACT.md`, `docs/ARCHITECTURE.md`, `docs/DATA_ASSUMPTIONS.md`, `docs/DEPLOY_VPS.md`, `docs/EVIDENCE.md`, `docs/EXTENDING.md`, `docs/GOVERNANCE.md`, `docs/INTEGRATION.md`, `docs/MODEL_CARD.md`, `docs/PROJECT_REPORT.md`, `docs/PROJECT_TITLE.md`, `docs/USER_STUDY.md`.
