# Integration Architecture (Prototype Reference)

> **Important disclaimer:** Paytm Rakshak is an independent hackathon prototype demonstrating an AI pre-payment risk layer for Indian UPI flows. It does **not** connect to live Paytm, NPCI, or bank APIs; all endpoints score synthetic data.

OpenAPI schema: `GET /openapi.json` (interactive Swagger UI at `/docs`).

```
UPI App UI / Client       Simulated Payment Orchestrator      Paytm Rakshak API             Analyst Console / Graph
       │                             │                               │                                 │
       │  initiate ₹X to VPA         │                               │                                 │
       │────────────────────────────>│ POST /api/v1/score (Idempotency-Key, ≤150 ms budget)            │
       │                             │──────────────────────────────>│ features + 6 detectors + policy │
       │                             │<──────────────────────────────│ ALLOW | WARN | HOLD + hi/en     │
       │   ALLOW: confirm sent       │                               │─── WARN/HOLD alert + UPI ctx ──>│
       │   WARN: Hindi warning + voice + 20s cool-off; user cancels or proceeds                        │
       │   HOLD: paused pending analyst check; appeal supported      │                                 │
       │                             │ POST /transactions/{id}/confirm {sent|cancelled}                │
       │                             │──────────────────────────────>│ committed history updated on sent│
       │                             │                               │<── analyst label (releases HOLD)│
       │                             │ POST /events (sim_swap / password_reset)                        │
       │                             │──────────────────────────────>│                                 │
```

## Sample `POST /api/v1/score` Request
```json
{
  "tx_id": "RAKSHAK-UPI-20261218-001",
  "type": "send_money",
  "payment_rail": "upi_collect",
  "upi_id": "cashback-approve309@ybl",
  "amount": 6000,
  "sender": "C00002",
  "receiver": "C90301",
  "device_id": "DC00002-0",
  "geo_cell": "MUM-04",
  "channel": "app",
  "on_call": true
}
```

## Sample Response (abridged)
```json
{
  "transaction_id": "RAKSHAK-UPI-20261218-001",
  "decision": "HOLD",
  "policy_decision": "HOLD",
  "mode": "enforce",
  "risk_score": 0.91,
  "reason_codes": ["R_UPI_COLLECT_SCAM", "R_SUSPICIOUS_VPA", "R_ON_CALL"],
  "customer_message": {
    "en": {"title": "Transfer paused for your safety", "reasons": ["..."], "body": "..."},
    "hi": {"title": "आपका खाता जोखिम में हो सकता है। कृपया भुगतान करने से पहले जानकारी की पुष्टि करें।", "reasons": ["..."], "body": "..."}
  },
  "model_version": "lgbm-20261218-115609",
  "policy_version": 4,
  "degraded": false,
  "alert_id": 591
}
```

## Additional Endpoints
- `GET /api/v1/graph/upi` & `GET /api/v1/graph/upi/{entity_id}` — Multi-entity investigative UPI Scam Relationship Graph (VPAs, phones, URLs, QRs, wallets, incidents, campaigns).
- `POST /api/v1/copilot/chat` & `/copilot/case-summary/{alert_id}` — Evidence-grounded investigation copilot citing `SOP-01` through `SOP-07`.
- `GET` & `POST /api/v1/response/guide` — Guided Post-Fraud Response Assistant (stateless; blocks credential inputs).
