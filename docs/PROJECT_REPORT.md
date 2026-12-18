# Paytm Rakshak — Project Report

> **Paytm Hackathon Project (Independent Prototype)**  
> Adapted from the open-source Shurokkha MFS fraud copilot (`DIU_Hackathon_final`); no official Paytm affiliation, endorsement, or live integration is claimed.

## 1. Problem Statement
Digital push-payment adoption across Indian UPI makes everyday transactions instantaneous and convenient, yet social-engineering attacks and unauthorized access erode user trust:
- Edited/fake UPI payment screenshots claiming erroneous over-credits.
- Malicious or unverified QR codes disguised as refunds or cashback claims.
- Fraudulent incoming UPI Collect requests tricking users into entering their UPI PIN.
- Fake customer-support/KYC impersonation and wrong-transfer refund scams.
- Account takeovers following SIM swap / PIN reset, money-mule forwarding chains, and structured near-limit payouts (`< ₹25,000`).

Once authorized, recovering siphoned funds is difficult and uncertain. Users need clear, localized warnings in natural Hindi (`hi`) and English (`en`) *before* authorizing, plus structured help afterwards; analysts need graph context and evidence-grounded investigation summaries rather than fragmented alerts.

## 2. Solution Architecture
**Paytm Rakshak** scores transactions pre-authorization (`POST /api/v1/score`) across six detectors (`rules`, `anomaly`, `lgbm`, `graph`, `agent_cashout`, `upi_scam`), enforces human-supervised `ALLOW` / `WARN` / `HOLD` policy tiers, explains verified risk drivers in Devanagari Hindi and English with speech synthesis fallback, visualizes cross-entity connections in a **UPI Scam Relationship Graph**, powers an **AI Fraud Investigation Copilot** cited strictly against `SOP-01`–`SOP-07`, and supports impacted users through a **Post-Fraud Response Assistant** (`/response`).

## 3. Core Capabilities Implemented
1. **Pre-Payment Safety Assistant (`/customer`):** Synthetic Indian user profiles across 8 regions, 10 UPI scam scenarios + 2 normal baselines, bilingual Hindi/English warning banner, 20-second cooling-off timer, appeal workflow, and Hindi (`hi-IN`) voice warnings with written text fallback.
2. **UPI Scam Relationship Graph (`/graph` & Case Detail):** Interactive multi-entity network over beneficiary wallets, synthetic UPI IDs, phone indicators, QR identifiers, phishing URLs, alert incidents, and scam campaigns with confidence scores and explicit investigative-signal disclaimers.
3. **AI Fraud Investigation Copilot (`/chat`, `/copilot`, Case Detail):** Answers five investigation questions (*Why flagged? Which indicators? Related incidents? Available evidence? Next steps?*) backed by real alert JSON, TreeSHAP drivers, and BM25-retrieved SOPs (`SOP-01`–`SOP-07`) with deterministic retrieval/evidence fallbacks when LLMs are unconfigured.
4. **Guided Post-Fraud Response Assistant (`/response`):** Generates chronological incident summaries and bank / helpline `1930` / `cybercrime.gov.in` checklists in Hindi & English, actively blocks pasted OTP/UPI PIN/password inputs (HTTP `422`), stores zero user narratives in the database, and states clearly that recovery is not guaranteed.
5. **Impact, Fairness & Admin Governance (`/dashboard`, `/study`, `/admin`):** Live PSI drift monitoring, segment fairness audit across Indian regions/age/KYC/personas, live `policy.yaml` hot-reload, model version switching, and Hindi randomized WARN user study tool (`/study`).

## 4. Synthetic ML Results (`lgbm-20261218-115609`)
Evaluated strictly on held-out days `80–89` (`22,151` transactions out of `183,438` synthetic records at `1.18%` fraud base rate):

| Configuration | PR-AUC | ROC-AUC | Recall @ 1% FPR |
|---|---|---|---|
| Rules only | 0.181 | 0.5948 | 17.7% |
| Logistic regression | 0.8001 | 0.9898 | 77.3% |
| LightGBM (no graph/anomaly) | 0.9383 | 0.9957 | 92.3% |
| **LightGBM + graph + anomaly (Paytm Rakshak)** | **0.9877** | **0.9995** | **97.9%** |

- **Policy-level test metrics:** Recall **94.0%** (`0.9398`), Precision **92.5%** (`0.9254`), False-Positive Rate **0.204%**, HOLD precision **99.4%**, Victim loss value flagged **95.8%** (`₹6,76,200` of `₹7,05,600`), estimated loss prevented **₹6,64,000** (under the explicit assumption that 60% of warned users cancel).
- **Robustness (`backend/reports/robustness.md`):** On unseen mule rings (graph features blinded), recall drops modestly from 98% to **95%** (`PR-AUC 0.986 → 0.972`); leave-one-scenario-out evaluation confirms deterministic rules/detectors catch zero-day patterns (`structuring`, `ATO`) alongside the classifier.
- **Fairness (`backend/reports/fairness.md`):** FPR stays balanced across regions (`0.16%–0.33%`), age bands (`0.00%–0.49%`), and KYC tiers (`0.09%–0.37%`), while highlighting higher friction on synthetic `"shopkeeper"` personas (`1.06%` FPR) for ongoing human threshold tuning.

## 5. Historical Baseline Attribution
Original baseline benchmark artifacts—including Docker multi-worker load/chaos tests (`docs/reports/load_test.md`), earlier GenAI template checks (`docs/reports/genai_eval.md`), and the original English/Bangla video (`docs/video/Shurokkha_Demo.mp4`)—belong to the pre-adaptation Shurokkha build and remain preserved with explicit labels in `docs/`.
