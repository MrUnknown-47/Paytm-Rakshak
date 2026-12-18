# Synthetic Data: Assumptions & Limitations

Generated deterministically by `backend/pipelines/generate_data.py` (`seed=42`):
- **Population:** 2,000 synthetic customers (including 19 recruited into structuring rings) + 104 mule / one-off wallets, 285 synthetic merchants, 153 payout agents, 31 enterprises (30 employers + 1 shell entity)
- **Window & Timezone:** 90 days starting `2026-06-01 00:00` **Asia/Kolkata (IST, UTC+5:30)**
- **Volume:** 183,438 transactions (`2,171` labelled fraud, `1.18%` fraud rate) across 8 Indian regions (`Maharashtra`, `Delhi NCR`, `Karnataka`, `Telangana`, `Uttar Pradesh`, `Gujarat`, `Tamil Nadu`, `West Bengal`) with synthetic city geo-cells (`MUM-xx`, `DEL-xx`, `BLR-xx`, etc.) and masked synthetic mobile identifiers (`SYN-91...`).

## Normal Behaviour Personas
Internal schema identifiers (`persona`) are preserved across the ML pipeline while UI labels adapt them to Indian UPI segments:

| Persona Key | Display Label | Share | Synthetic Behaviour |
|---|---|---|---|
| `student` | Student | 20% | Top-ups on the 1st/15th; recharges, merchant scans, P2P peer transfers |
| `garments_worker` | Factory / Gig worker | 22% | Salary around day 7; partial cash-out; family remittance transfers |
| `professional` | Salaried professional | 22% | Salary day 1; utility bills; merchant payments; family transfers |
| `remittance_receiver` | Family remittance user | 12% | Receives family transfers; higher vulnerability weight in scam sampling |
| `shopkeeper` | Kirana merchant | 12% | Steady local payer inflow + evening cash-out settlements (`₹5k–₹24.9k`, legit near-limit look-alike) |
| `fcommerce_seller` | Social-commerce seller | 5% | High fan-in from first-time payers (crucial legitimate look-alike of money-mule collectors) |
| `freelancer` | Freelancer | 12% | Irregular payouts; higher late-night legitimate transfer ratio (`25%`) |

## Synthetic Corpus & Live UPI Attack Scenarios
1. **Six Behavioral Corpus Families (`generate_data.py`):**
   - `S1_ato`: SIM swap + PIN reset + new device + cross-city geo change + rapid night drains
   - `S2_prize_scam`: round processing-fee transfer to unfamiliar collector / lone wallet
   - `S3_refund_scam`: stranger bait transfer (`₹200–₹1,200`) followed within minutes by larger `₹2,000–₹9,000` "refund"
   - `S4_mule_forward` / `S4_mule_cashout`: multi-hop rings collecting from multiple victims, forwarding 90–98%, and cashing out rapidly
   - `S5_structuring`: split payouts (`₹23,600–₹24,990`) clustered just below the `₹25,000` threshold
   - `S6_social_engineering`: live call / coaching transfers on victim's own device to unfamiliar collector handles
2. **Additional Real-Time UPI Attack Scenarios (`simulator.py` + `UpiScamDetector` + `registry.py`):**
   - Fake UPI payment screenshot (`fake_upi_screenshot`), Suspicious unverified QR (`suspicious_qr`), Fraudulent UPI Collect request (`upi_collect_scam`), Fake customer support/KYC impersonation (`fake_support_impersonation`), Suspicious VPA/phishing link (`suspicious_vpa`). These attach synthetic UPI metadata (`payment_rail`, `upi_id`, `qr_id`, `qr_verified`, `screenshot_claimed`, `support_impersonation`, `phishing_url`) evaluated in real time without altering the 46-feature LightGBM training schema.

## Evaluation Hygiene & Known Limitations
- Strict time split: train days `0–69`, validation `70–79` (early stopping, Platt calibration, threshold tuning), held-out test `80–89`.
- Point-in-time feature extraction prevents future data leakage; segment attributes (`division`, `age_band`, `kyc_level`, `persona`) and raw clock hour are excluded from LightGBM inputs.
- **Honest limitation:** Because both normal and adversarial behaviours are synthetically simulated, offline accuracy metrics are substantially cleaner than live production UPI traffic where fraudsters constantly shift handles, timestamps, and social tactics.
