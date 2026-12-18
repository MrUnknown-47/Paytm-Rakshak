# Evaluation evidence pack

Synthetic data, time-based split, test window = last 10 days (22,151 transactions).
Thresholds and calibration are learned on the validation window only. Brackets are bootstrap 95% confidence intervals.
These numbers show method and relative value; production performance must come from shadow mode on real traffic.

## 1. Ablation: what each layer adds

| System | PR-AUC | Recall @ 1% FPR | Fraud flagged | Loss value caught | FP per 10k legit | HOLDs/day | Expected cost/day (₹) | ECE |
|---|---|---|---|---|---|---|---|---|
| Rules only | 0.181 (15.3%–21.6%) | 17.7% | 17.6% (14.6%–21.0%) | 62.1% (54.6%–71.8%) | 17.1 (11.6–23.2) | 3.9 | 39,337 | 0.0225 |
| LightGBM only | 0.942 (92.6%–95.4%) | 92.9% | 88.6% (86.1%–91.3%) | 91.4% (87.6%–94.2%) | 45.0 (36.2–53.8) | 47.1 | 12,533 | 0.0060 |
| + Isolation Forest | 0.943 (92.8%–95.5%) | 92.9% | 89.3% (86.8%–91.8%) | 91.6% (87.7%–94.5%) | 45.0 (37.0–53.8) | 47.1 | 12,556 | 0.0060 |
| + Graph features | 0.986 (98.0%–99.1%) | 97.6% | 92.8% (90.6%–94.6%) | 91.4% (87.2%–95.0%) | 3.7 (1.4–6.0) | 53.1 | 9,629 | 0.0040 |
| **Full Paytm Rakshak** | 0.978 (96.9%–98.3%) | 96.7% | 93.3% (91.3%–95.0%) | 93.6% (91.0%–96.3%) | 21.8 (15.8–28.8) | 53.1 | 8,828 | 0.0040 |

**Marginal contribution** (each row compared with the row above):

| Layer added | Fraud flagged | Mule-ring recall | Expected cost/day |
|---|---|---|---|
| LightGBM only | +71.1% | +90.7% | -26,804 ₹ |
| + Isolation Forest | +0.7% | +0.9% | +23 ₹ |
| + Graph features | +3.4% | +3.0% | -2,927 ₹ |
| Full Paytm Rakshak | +0.5% | +0.0% | -801 ₹ |

Full Paytm Rakshak's PR-AUC uses the fused score max(model, rules); its decisions come from the real policy engine
(rules, model, graph, anomaly and agent cash-out detectors).

## 2. Cost function and cost-optimal thresholds

`Cost = missed victim loss + (1 − warn_heeded) × warned victim loss + missed other fraud × ₹200 + false WARN × ₹20 + false HOLD × ₹150 + analyst minutes × ₹8`

Assumptions: warn heeded 60%, 6 analyst minutes per HOLD, 1 per WARN alert.

| Thresholds | warn_t | hold_t | Fraud flagged | FP per 10k | HOLDs/day | Expected cost/day (₹) |
|---|---|---|---|---|---|---|
| Learned (1% FPR / 90% precision) | 0.050 | 0.117 | 93.3% | 21.8 | 53.1 | 8,828 |
| Cost-optimal (grid search on validation) | 0.050 | 0.653 | 93.3% | 21.8 | 48.6 | 10,889 |

## 3. New fraud families (leave one family out of training)

| Family never seen in training | Test cases | Model alone | Full system | Full-system FP per 10k |
|---|---|---|---|---|
| account takeover | 41 | 63.4% | 100.0% | 22.2 |
| prize scam | 91 | 48.4% | 48.4% | 19.9 |
| refund scam | 42 | 33.3% | 47.6% | 22.7 |
| mule network | 334 | 29.3% | 38.3% | 19.9 |
| structuring | 44 | 0.0% | 61.4% | 20.4 |
| social engineering | 29 | 72.4% | 72.4% | 22.7 |

The gap between the two columns is what the rules, graph, anomaly and agent cash-out layers add for fraud the model has never seen.

## 4. Distribution shift

| Setting | Full-system recall | Model-only recall | Loss value caught | FP per 10k | ECE |
|---|---|---|---|---|---|
| Test window as generated | 93.3% | 92.8% | 93.6% | 21.8 | 0.0040 |
| Earlier half of test window | 98.2% | 98.2% | 99.7% | 25.7 | 0.0020 |
| Later half of test window | 89.1% | 88.1% | 88.4% | 17.8 | 0.0059 |
| Covariate shift (30% new users, 10% new phones, festival amounts ×3) | 93.3% | 92.8% | 93.6% | 116.8 | 0.0018 |
| Adversarial drift (smaller amounts, slower mules, old devices) | 76.9% | 76.6% | 80.2% | 21.8 | 0.0119 |

Shifts are applied to the test features (a stress test of the decision layer), not by regenerating history.

## 5. Adversarial rounds (attacker adapts, defender retrains)

| Round | Attack | Recall under attack, before retrain | After retrain on the attack | FP per 10k after | Clean-data recall after |
|---|---|---|---|---|---|
| 1 | moderate | 76.9% | 95.3% | 22.2 | 92.8% |
| 2 | strong | 91.7% | 99.3% | 22.7 | 93.5% |

## 6. Leakage audit

A feature that separates fraud from legitimate traffic on its own would be a generator 'tell'.

| Feature | ROC-AUC alone |
|---|---|
| anomaly_score | 0.846 |
| s_hist_count | 0.807 |
| s_mins_since_inflow | 0.806 |
| s_inflow_ratio_24h | 0.754 |
| amount | 0.739 |
| amount_log | 0.739 |
| amount_to_limit | 0.739 |
| s_g_comm_cashout | 0.719 |

| Feature | Share of model gain |
|---|---|
| s_mins_since_inflow | 16.0% |
| s_g_fwd | 12.0% |
| r_g_fwd | 9.4% |
| s_hist_count | 9.0% |
| type_code | 6.8% |
| r_tenure_days | 6.6% |
| s_inflow_ratio_24h | 3.8% |
| r_g_pr_pct | 3.2% |

Flagged (single-feature AUC ≥ 0.95 or gain share ≥ 40%): none.

## 7. Harder synthetic data (overlapping behaviour)

Legitimate users change phones (4×), replace SIMs, transact at night (2.5×) and send large one-off amounts;
fraudsters copy normal amounts, 40% of takeovers use the victim's own phone, half of mules wait 2–12 hours.

| Model (hard data) | PR-AUC | Recall @ 1% FPR |
|---|---|---|
| rules only | 0.114 | 12.8% |
| logistic regression | 0.710 | 69.4% |
| lightgbm no graph no anomaly | 0.890 | 85.0% |
| lightgbm full | 0.971 | 96.4% |

Full system on hard data: precision 89.7%, recall 88.6%, FPR 0.28%, victim-loss value flagged 82.8%.

| Scenario | Flagged (hard data) |
|---|---|
| S1_ato | 100% |
| S2_prize_scam | 59% |
| S3_refund_bait | 74% |
| S3_refund_scam | 96% |
| S4_mule_cashout | 99% |
| S4_mule_forward | 99% |
| S5_structuring | 100% |
| S6_social_engineering | 49% |

## 8. Fairness by segment

Constraint: equalise false-positive burden **without lowering recall for high-risk groups** (elderly, new users).

**division**

| Group | FPR | FNR | Warning rate | ECE | Transactions |
|---|---|---|---|---|---|
| Delhi NCR | 0.30% | 12.7% | 0.33% | 0.0043 | 3,362 |
| Gujarat | 0.33% | 16.7% | 0.28% | 0.0018 | 1,807 |
| Karnataka | 0.20% | 4.1% | 0.25% | 0.0088 | 3,230 |
| Maharashtra | 0.17% | 6.5% | 0.27% | 0.0030 | 4,865 |
| Tamil Nadu | 0.16% | 15.6% | 0.26% | 0.0045 | 1,910 |
| Telangana | 0.22% | 0.0% | 0.27% | 0.0005 | 2,244 |
| Uttar Pradesh | 0.21% | 12.1% | 0.24% | 0.0024 | 2,450 |
| West Bengal | 0.22% | 6.7% | 0.21% | 0.0064 | 1,874 |

**age_band**

| Group | FPR | FNR | Warning rate | ECE | Transactions |
|---|---|---|---|---|---|
| 18-24 | 0.07% | 5.6% | 0.12% | 0.0059 | 7,557 |
| 25-34 | 0.11% | 3.5% | 0.18% | 0.0024 | 5,627 |
| 35-44 | 0.41% | 6.6% | 0.45% | 0.0027 | 4,705 |
| 45-54 | 0.49% | 36.0% | 0.52% | 0.0036 | 3,094 |
| 55-64 | 0.00% | 0.0% | 0.00% | 0.0035 | 407 |
| 65+ | 0.58% | 30.0% | 0.57% | 0.0122 | 352 |

**kyc_level**

| Group | FPR | FNR | Warning rate | ECE | Transactions |
|---|---|---|---|---|---|
| 1.0 | 0.13% | 5.7% | 0.15% | 0.0048 | 8,003 |
| 2.0 | 0.24% | 7.3% | 0.30% | 0.0039 | 9,876 |
| 3.0 | 0.37% | 11.6% | 0.41% | 0.0026 | 3,863 |

**persona**

| Group | FPR | FNR | Warning rate | ECE | Transactions |
|---|---|---|---|---|---|
| fcommerce_seller | 0.26% | – | 0.25% | 0.0019 | 1,573 |
| freelancer | 0.12% | 4.1% | 0.22% | 0.0040 | 2,705 |
| garments_worker | 0.03% | 5.2% | 0.15% | 0.0037 | 3,954 |
| professional | 0.06% | 14.0% | 0.08% | 0.0023 | 4,805 |
| remittance_receiver | 0.27% | 20.0% | 0.26% | 0.0087 | 1,143 |
| shopkeeper | 1.06% | 12.0% | 1.05% | 0.0017 | 2,939 |
| student | 0.05% | 5.1% | 0.09% | 0.0073 | 4,623 |

**tenure**

| Group | FPR | FNR | Warning rate | ECE | Transactions |
|---|---|---|---|---|---|
| <90d | 0.36% | 3.2% | 0.47% | 0.0064 | 2,966 |
| >=90d | 0.20% | 8.4% | 0.23% | 0.0036 | 19,185 |

**Merchant-aware fix** (registered shops / online sellers). *Before* = the same system with merchant awareness switched off
(graph fan-in, agent cash-out detector and the policy override); *after* = as deployed. HOLD rules are unchanged:

| Measure | Before | After |
|---|---|---|
| FPR, merchants as senders (%) | 2.679 | 0.781 |
| FPR, payments to merchants (%) | 0.071 | 0.057 |
| FPR, all legitimate (%) | 0.612 | 0.218 |
| Fraud recall | 0.933 | 0.933 |
| Fraud recall, age 65+ | 0.7 | 0.7 |

## 9. Calibration

ECE before calibration 0.0056 (Brier 0.0046); after Platt scaling 0.0040 (Brier 0.0032).

| Predicted | n | Mean predicted | Observed fraud rate |
|---|---|---|---|
| 0–0.001 | 21376 | 0.0000 | 0.0005 |
| 0.001–0.01 | 185 | 0.0032 | 0.1027 |
| 0.01–0.05 | 43 | 0.0206 | 0.3023 |
| 0.05–0.1 | 14 | 0.0700 | 0.6429 |
| 0.1–0.25 | 19 | 0.1686 | 0.9474 |
| 0.25–0.5 | 18 | 0.3759 | 0.8889 |
| 0.5–0.75 | 22 | 0.6224 | 1.0000 |
| 0.75–1 | 474 | 0.9849 | 1.0000 |
