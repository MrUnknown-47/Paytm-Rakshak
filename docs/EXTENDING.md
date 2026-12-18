# Extending Paytm Rakshak

Common modular extension paths across rules, features, detectors, Hindi/English templates, and UPI simulator flows:

## Add a Rule (hot-reloaded)
Append to `backend/config/rules.yaml`:
```yaml
  - name: NEW_MERCHANT_HIGH_AMOUNT
    description: First payment to a newly onboarded handle > 3x usual spend
    when: "type_code == 2 and is_new_recipient == 1 and r_tenure_days < 7 and amount_ratio >= 3"
    score: 0.7
    reason: R_NEW_RECIPIENT
```
Available names are features in `app/features/engine.py` and `registry.py`. Sandbox functions: `min`, `max`, `abs`.

## Update Policy Thresholds or Tiers
Edit `backend/config/policy.yaml` or save via **Admin → Decision policy → Validate & save**. Invalid syntax/actions are rejected before swapping.

## Add a Feature
In `backend/app/features/registry.py`:
```python
@feature("my_upi_signal")
def _my_upi_signal(f: dict, tx: dict) -> float:
    return float(bool(tx.get("custom_flag")))
```
Add non-ML rule features to `NON_MODEL_FEATURES` to use immediately without retraining, or leave in model features and run `python -m pipelines.run_all --skip-data` to retrain LightGBM.

## Add a Detector Plug-In
1. Create `backend/app/detectors/my_detector.py` implementing `name: str` and `score(ctx: ScoringContext) -> Signal` (see `upi_scam.py` for a clean example).
2. Register it in `backend/config/detectors.yaml`.
3. Reference `<name> >= threshold` in `backend/config/policy.yaml`.
4. Add unit/API tests in `backend/tests/test_rakshak.py`.

## Add Reason-Code Messages (English + Hindi)
Add the key (`en` + natural Devanagari `hi`) in `backend/app/i18n/messages.yaml`, and register its factual predicate in `CONDITIONS` (and `FEATURE_REASON` if SHAP-driven) inside `backend/app/explain/reason_codes.py`.

## Add a Simulator Scenario
Add metadata (`title`, `title_hi`, `description`, `story_hi`, `expected`, `payment_rail`) to `SCENARIOS` and its setup branch in `run_scenario()` inside `backend/app/api/v1/simulator.py`.
