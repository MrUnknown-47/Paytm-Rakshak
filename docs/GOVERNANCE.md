# Governance, Privacy & Safety

## Human Oversight & Decision Boundaries
- **The AI explains risk signals; humans make consequential decisions.** No automated permanent account freeze or irreversible enforcement action exists.
- **`ALLOW` / `WARN` / `HOLD` guarantees:** `WARN` presents verified Hindi/English risk signals, safer alternatives, a 20-second cooling-off timer, and clear cancellation without certainty claims. `HOLD` pauses a high-risk simulated transfer for human review (SOP-05 target SLA: 15 minutes).
- **Customer appeals:** Any `WARN`/`HOLD` decision supports customer appeal (`POST /transactions/{id}/appeal`). Appealed items prioritize to the top of the analyst queue, and a `legit` decision releases pending `HOLD` transfers while feeding retraining labels.
- **Model governance:** New bundles are stored in `backend/models/registry/` and activated only via audited admin action (`ADMIN_PASSWORD`).

## Role-Based Access Control
| Role | Permitted Actions | Restricted From |
|---|---|---|
| `customer` | Score own synthetic transfers, confirm/cancel, appeal, use Post-Fraud Response Assistant, participate in user study | Viewing alert queues, other users, SOP prompts, admin controls |
| `analyst` | Review alert queue, inspect case evidence & SHAP drivers, explore UPI Scam Relationship Graph, query grounded Copilot, submit feedback labels, view fairness & PSI drift | Editing `policy.yaml` or activating models |
| `admin` | Validate/reload policy, switch model registry versions, rebuild graph snapshots | Protected by `ADMIN_PASSWORD`; completely disabled in `production` when unset |

## Privacy, Credentials & Security Safeguards
- **Strict Non-Credential Policy:** No screen or API endpoint asks for, accepts, or stores UPI PIN, MPIN, OTP, CVV, bank passwords, or recovery codes. The Post-Fraud Response Assistant (`POST /api/v1/response/guide`) actively inspects text inputs for credential patterns, rejects them with HTTP `422`, warns the user, and stays completely stateless (no DB persistence of narrative forms).
- **No False Reversal Promises:** Post-fraud guidance explicitly informs users in Hindi and English that organizing reports for bank disputes, `1930`, and `cybercrime.gov.in` cannot guarantee fund reversal.
- **Graph Investigative Framing:** The UPI Scam Relationship Graph displays explicit notices that connections indicate shared indicators or proximity, **never proof of common ownership or criminal conduct**.
- **LLM Safety:** Gemini/Anthropic calls receive pseudonymous identifiers only, isolate user/memo text in `<untrusted_data>` tags, validate output numbers against structured evidence (`numbers_grounded`), filter citations strictly against retrieved SOPs/reason codes, and degrade gracefully to deterministic templates when keys are absent or unavailable.
- **Indian Digital-Payment Safety Context:** Security controls are conceptually aligned with Indian digital payment safety practices (pre-transaction friction for social engineering, human review for high-risk holds, data minimization, append-only audit trails). **No formal regulatory certification, legal compliance sign-off, or official Paytm/NPCI integration is claimed.**

## Fairness & Drift Monitoring
- `backend/reports/fairness.md` tracks false-positive rates across regions (`division`), age bands, KYC levels, personas, and account tenure (note: synthetic persona `"shopkeeper"` currently shows elevated FPR `1.06%` vs `0.03%–0.19%` for other personas, highlighting why the `merchant_sender` override and human review remain essential).
- `GET /api/v1/metrics/drift` calculates live Population Stability Index (PSI) across key features and flags drift (`> 0.25`) for human-approved retraining.
