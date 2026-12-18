> **Historical Baseline Report (Pre-Transformation):** Measured on 20 alerts using `source: template` fallback prior to adding SOP-07 and UPI Q&A fallback enhancements. See `backend/tests/test_rakshak.py` for automated Paytm Rakshak Copilot Q&A grounding tests.

# GenAI case-summary evaluation

20 alerts (10 HOLD, 10 WARN), summary source: template 20.

| Check | Pass rate |
|---|---|
| Every number grounded in the evidence | 100% |
| Every citation is a real reason code or retrieved SOP | 100% |
| States the alert's real decision, never another | 100% |
| Recommends at least one SOP-referenced action | 100% |
| Fabricated numbers are rejected by the guard | yes |

No failures.

