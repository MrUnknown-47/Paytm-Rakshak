# Architecture

## Request Lifecycle: `POST /api/v1/score`

1. **Validate** (Pydantic v2): wallet/node pattern, amount bounds (`0 < amount <= 1,000,000`), transaction type, UPI rail (`upi_p2p`, `upi_merchant`, `upi_qr`, `upi_collect`, `payout`), optional synthetic UPI handle (`upi_id`), QR verification state (`qr_verified`), screenshot/support flags, and memo length (memo is treated as untrusted text and never interpreted).
2. **Idempotency:** `Idempotency-Key` header or `tx_id` → under a cross-worker lock, a previously scored key replays the stored decision (`idempotent_replay: true`).
3. **Point-in-Time Features** (`app/features`): `FeatureEngine.compute()` reads per-account state accumulated strictly from earlier committed transfers, merges rolling 14-day graph snapshot metrics, and computes derived UPI rail/VPA features. Train and serve execute the same engine.
4. **Six Plug-In Detectors** (`app/detectors`, configured in `config/detectors.yaml`):
   - `rules`: hot-reloaded YAML expressions over features (ATO combo, recent PIN reset + new device, structuring, high fan-in, on-call, wrong-transfer refund).
   - `anomaly`: compiled Isolation Forest (`1.4 ms/row` class equivalent to scikit-learn); writes `anomaly_score` into features.
   - `lgbm`: calibrated LightGBM model consuming the 46 core model features (unchanged schema; new UPI rail indicators stay outside model features so policy rules/UPI detector evolve without breaking model compatibility).
   - `graph`: Louvain community fan-in, cash-out ratio, forwarding ratio, and live fan-in with merchant-profile discounting.
   - `agent_cashout`: payout-point surge and fresh-inflow draining detector.
   - `upi_scam`: evaluates fake screenshot claims, unverified QR scans, incoming UPI Collect scams, fake customer-support/KYC impersonation, suspicious VPA keywords, and phishing URL indicators.
   A detector failure sets `ok=false` while scoring continues cleanly in degraded mode.
5. **Policy** (`app/policy`): evaluates ordered tiers (`HOLD` → `WARN` → `ALLOW`) in `config/policy.yaml` inside a sandboxed AST evaluator, applies rollout `mode` (`shadow`, `warn`, `enforce`) and segment overrides, and pins one model + detector snapshot per request.
6. **Explain** (on `WARN` / `HOLD`): deterministic rules + TreeSHAP attribution + detector reasons are filtered by factual `CONDITIONS` in `app/explain/reason_codes.py`, then formatted in Devanagari Hindi (`hi`) and English (`en`) from `app/i18n/messages.yaml`.
7. **Persist & Confirm** (`/transactions/{id}/confirm`): conditional SQL update moves `PENDING` → `SENT` or `CANCELLED`. Cancelled `WARN`/`HOLD` transactions increment `scams_averted_total`. Held payments require an analyst `legit` label to release.

## Investigation, Graph & Recovery APIs

- **UPI Scam Relationship Graph** (`app/graph/upi_graph.py`, `GET /api/v1/graph/upi` & `/graph/upi/{entity_id}`): merges 2-hop transaction edges with DB alerts and UPI payload indicators (`upi_id`, `phone`, `url`, `qr_code`, `incident`, `campaign`) and attaches edge confidence scores plus an explicit non-proof investigative disclaimer.
- **Grounded AI Investigation Copilot** (`app/genai/copilot.py`, `/copilot/case-summary/{id}`, `/copilot/ask`, `/copilot/chat`): retrieves SOP excerpts (`SOP-01` through `SOP-07`) via BM25, builds compact evidence JSON, validates every numeric figure against the evidence (`numbers_grounded`), and provides structured evidence-backed Q&A fallbacks when LLM keys are disabled or unavailable.
- **Post-Fraud Response Assistant** (`app/api/v1/response.py`, `GET`/`POST /api/v1/response/guide`): stateless helper organizing victim incident timelines, checklists, official `1930` / `cybercrime.gov.in` guidance, and strict regex + Pydantic guards blocking accidental submission of OTPs, UPI PINs, MPINs, CVVs, or passwords (`422`). Never persists user incident narratives.

## Degradation Ladder
| Condition | Behaviour |
|---|---|
| `LLM_PROVIDER=none` / key unset / timeout / hallucinated number | Deterministic template summary & evidence-grounded Q&A (`source: "retrieval"` / `"template"`) |
| Missing/corrupt ML model bundle | Rules, Graph & `upi_scam` continue scoring; health reports `degraded` (`model_version: "rules-only"`) |
| Single detector throws exception | Treated as score `0`, `ok: false`, scoring proceeds |
| Whole scoring engine error | Falls back to `on_scoring_error` in `policy.yaml` (`WARN` fail-safe by default) |
| Redis unavailable | Seamless fallback to process-local memory cache, rate limiter & wallet store |

## Security & Multi-Worker State
- **Roles:** JWT (`HS256`) separating `customer`, `analyst`, and `admin`. `ADMIN_PASSWORD` is never compiled into the frontend and disables admin mutations in production if unset.
- **Shared state:** With `REDIS_URL`, wallet state, live graph edges, sliding drift windows, idempotency locks, rate-limit buckets, and Prometheus snapshots synchronize across API workers. Database migrations run automatically via Alembic (`0001`–`0003`).
- Historical baseline Docker load-test findings on the pre-adaptation stack are preserved in [docs/reports/load_test.md](reports/load_test.md).
