# Robustness report

Operating point: 1% legitimate FPR (threshold learned on validation). Same time-based split as the headline evaluation.

## 1. Leave-one-scenario-out (new fraud pattern)

The model is retrained **without** one fraud family, then tested on that family.

| Fraud family | Test cases | Recall when seen in training | Recall when never seen |
|---|---|---|---|
| account takeover | 41 | 100% | 88% |
| prize scam | 91 | 96% | 78% |
| refund scam | 42 | 90% | 52% |
| mule network | 334 | 99% | 53% |
| structuring | 44 | 100% | 30% |
| social engineering | 29 | 86% | 76% |

These figures are for the **ML model alone**. In the deployed system the deterministic rules
(near-limit cash-outs, SIM-swap + PIN-reset combo, etc.) and the graph detector run alongside it, which is
why a family the model has never seen (e.g. structuring) is still caught by policy.


## 2. Unseen mule ring (graph features unavailable)

Graph features of every test fraud case are replaced with typical legitimate values, as if the ring were brand new.

| Setting | Recall @ 1% FPR | PR-AUC |
|---|---|---|
| With graph features | 98% | 0.986 |
| Unseen ring (no graph signal) | 95% | 0.972 |

| Fraud family | Recall, unseen ring |
|---|---|
| account takeover | 100% |
| prize scam | 100% |
| refund scam | 74% |
| mule network | 94% |
| structuring | 100% |
| social engineering | 100% |

## 3. Calibration of the displayed fraud probability

Expected calibration error **0.0040**, Brier score 0.0032, base fraud rate 2.62%.

| Predicted probability | Transactions | Mean predicted | Observed fraud rate |
|---|---|---|---|
| 0–0.001 | 21376 | 0.0000 | 0.0005 |
| 0.001–0.01 | 185 | 0.0032 | 0.1027 |
| 0.01–0.05 | 43 | 0.0206 | 0.3023 |
| 0.05–0.1 | 14 | 0.0700 | 0.6429 |
| 0.1–0.25 | 19 | 0.1686 | 0.9474 |
| 0.25–0.5 | 18 | 0.3759 | 0.8889 |
| 0.5–0.75 | 22 | 0.6224 | 1.0000 |
| 0.75–1 | 474 | 0.9849 | 1.0000 |
