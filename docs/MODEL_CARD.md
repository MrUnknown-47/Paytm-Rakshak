# Model Card: Paytm Rakshak Risk Model (`lgbm-20261218-115609`)

## Intended Use
Real-time risk scoring of simulated Indian UPI transfers to (a) warn users in plain Hindi or English before likely scam authorizations, (b) hold high-risk account-takeover, impersonation, or mule-chain transfers for human review, and (c) rank investigation alerts in the analyst console. **Not** intended for automated irreversible account bans, credit scoring, or live Paytm/NPCI production deployment without shadow evaluation on governed payment data.

## Model & Companion Detectors
- **Primary classifier (`lgbm`):** LightGBM binary classifier (15 leaves selected via grid search over 15/31/63 leaves on validation PR-AUC), Platt-calibrated (sigmoid) on validation.
- **46 Model Features:** Amount deviations, transaction velocity, recipient novelty/fan-in, device recency, SIM-swap/PIN-reset timing, geo-cell change, inflow-to-outflow timing, structuring indicators, 9 transaction-graph metrics (Louvain community fan-in, cash-out ratio, forwarding, PageRank), derived interactions, and the compiled Isolation Forest anomaly percentile (`anomaly_score`).
- **Companion Detectors (`config/detectors.yaml`):**
  - `rules`: deterministic hot-reloadable YAML expressions.
  - `anomaly`: compiled Isolation Forest (`1.4 ms/row` class).
  - `graph`: merchant-aware mule-network risk score.
  - `agent_cashout`: payout-point surge and fresh-inflow draining detector.
  - `upi_scam`: deterministic Indian UPI vector detector (`screenshot_claimed`, unverified `upi_qr`, `upi_collect`, `support_impersonation`, suspicious VPA tokens, phishing URL indicators) separated from the 46-feature LightGBM schema so it updates instantaneously via policy rules without retraining.
- **Explanations:** Exact TreeSHAP (`pred_contrib`) and detector signals mapped to verified reason codes rendered in natural Hindi (`hi`) and English (`en`) only when factual `CONDITIONS` hold.

## Synthetic Data (`lgbm-20261218-115609`)
100% synthetic data (`backend/pipelines/generate_data.py`, seed 42, Asia/Kolkata IST, 8 Indian regions): `183,438` transactions (`2,171` labelled fraud, `1.18%` base rate). Time split: `138,880` train / `22,407` validation / `22,151` held-out test (`days 80–89`).

## Validation-Learned Thresholds
`warn_t = 0.05` (`max(0.05, 99th pct legit)`) · `hold_t = 0.10` (`min score ≥90% precision`, floor `warn_t + 0.05`). New accounts (`<30 d`) use `warn_t × 0.8`.

## Synthetic Test Performance (`lgbm-20261218-115609`)
| Metric | Measured Value (Synthetic Test Window) |
|---|---|
| PR-AUC / ROC-AUC | **0.9877 / 0.9995** (vs. `0.181` rules-only PR-AUC) |
| Recall @ 1% FPR | **97.9%** (`0.9793`) |
| Full System Recall / Precision (via policy) | **94.0%** (`0.9398`) / **92.5%** (`0.9254`) |
| False-Positive Rate (legit) | **0.204%** (`0.00204`) |
| HOLD Precision | **99.4%** (`0.9944`) |
| Victim Loss Flagged / Est. Prevented | **95.8%** (`₹6,76,200` of `₹7,05,600`) / **₹6,64,000** (at assumed 60% WARN cancel rate) |
| Brier Score / ECE | `0.00322` / `0.0040` |

**Per-Scenario Recall (synthetic corpus):** S1 ATO `100%`, S2 Prize Scam `84.6%`, S3 Refund Bait `47.6%`, S3 Refund Scam `95.2%`, S4 Mule Forward `98.7%`, S4 Mule Cash-out `99.5%`, S5 Structuring `100%`, S6 Social Engineering `79.3%`. Real-time UPI simulator vectors (`fake_upi_screenshot`, `suspicious_qr`, `upi_collect_scam`, `fake_support_impersonation`, `suspicious_vpa`) are verified `WARN`/`HOLD` through `UpiScamDetector` in `backend/tests/test_rakshak.py`.

## Fairness Audit (`backend/reports/fairness.md`)
Segment attributes are excluded from model inputs and audited across `division` (Indian regions, `0.16%–0.33%` FPR, `flag: false`), `age_band` (`0.00%–0.49%` FPR, `flag: false`), `kyc_level` (`0.09%–0.37%` FPR, `flag: false`), `tenure_bucket` (`<90d` `0.29%` vs `>=90d` `0.20%`, `flag: false`), and `persona`. Notice: `"shopkeeper"` (kirana merchant look-alikes) shows `1.06%` FPR (`flag: true`, `max_min_ratio: 40.92`), motivating continued human review and validation of the `merchant_sender` override currently logged in shadow mode.

## Limitations & Next Steps Before Any Live Pilot
1. Synthetic patterns understate adversarial entropy in real NPCI/UPI payment streams.
2. Human-subject warning cancel rates in `/study` have not yet been empirically gathered.
3. Requires shadow-mode validation on anonymized, governed production transactions before enforcing customer interventions.
