# Problem Evidence: Why the Pre-Payment UPI Moment Matters

Every number below is explicitly labeled as **Public Context** (official Indian digital-payment / cybercrime framework) vs **Synthetic Simulation** (prototype estimates from `backend/reports/metrics.json`). Prototype metrics demonstrate methodology only and never represent live production Paytm or NPCI statistics.

## 1. Indian UPI Ecosystem & Push-Payment Fraud Context (Public Context)
- **Scale:** UPI processes billions of monthly peer-to-peer (P2P) and merchant (P2M) push payments across India (`npci.org.in` / Press Information Bureau `pib.gov.in` reporting 18.4+ billion monthly transactions in mid-2025 and over 24,000 crore annual transactions in FY 2025–26).
- **Prevalent Attack Vectors:**
  1. Fake UPI payment screenshots claiming erroneous over-credits.
  2. Unverified QR codes sent over chat/SMS claiming cashbacks or advance payouts.
  3. Fraudulent incoming UPI Collect requests tricking users into entering their UPI PIN.
  4. Fake customer support / KYC / account-block impersonation calls.
  5. Wrong-transfer refund scams (small bait deposit followed by demand for larger transfer).
  6. Prize / festive-draw advance processing-fee lures.
  7. Suspicious beneficiary handles (`@ybl`, `@okaxis`, `@okicici`, etc.) paired with external phishing links.
  8. Account takeovers following SIM swap and device/location shifts.
  9. Live-call social engineering inducing panic and secrecy.
  10. Rapid money-mule forwarding chains and split sub-threshold payouts (`< ₹25,000`).
- **Official National Reporting Channels:** Ministry of Home Affairs I4C National Cyber Crime Helpline **1930** and portal **cybercrime.gov.in**, alongside issuing bank / UPI app dispute desks.

## 2. Control-Point Analysis: Stopping Harm Before Authorization
| Stage | Control Available | Fund Reversibility | Trade-off |
|---|---|---|---|
| Onboarding / e-KYC | Identity verification | Nothing lost yet | Does not catch genuine accounts targeted or rented later |
| Device / SIM event | SIM-swap & passcode alerts | No payment payload yet | High false alarms on legitimate phone upgrades |
| **Pre-payment (`/score`, Paytm Rakshak)** | **Real-time signals + Hindi/English WARN or HOLD** | **Funds still in sender's account** | **Low server overhead (~5 ms compute); friction concentrated on ~0.20% of legit synthetic transfers** |
| Post-settlement dispute | Bank / NPCI dispute + 1930 / `cybercrime.gov.in` | Uncertain once layered through mule chains | Victim anxiety, investigation load, non-guaranteed recovery |

## 3. Cost-Function Framework (Synthetic Benchmark Assumptions)
Threshold evaluation and daily simulated cost trade-offs in `backend/pipelines/evaluation.py` and `backend/app/api/v1/insights.py` use transparent INR cost assumptions:
```
Cost = missed victim loss + (1 − warn_heeded) × warned victim loss
     + missed other fraud × ₹200
     + false WARN × ₹20 + false HOLD × ₹150
     + analyst minutes × ₹8
```
With assumed pilot parameters (`warn_heeded = 60%`, `6` min analyst review on HOLD with copilot, `1` min per WARN alert). Real deployments must substitute empirical dispute costs and pilot-measured warning cancel rates (via `/study`).
