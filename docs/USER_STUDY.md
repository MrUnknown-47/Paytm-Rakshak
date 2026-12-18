# WARN Warning Effectiveness User Study Protocol

**Research Question:** How often do Indian UPI users cancel a suspicious scam transfer after seeing a plain-Hindi risk explanation versus a generic warning or no warning, while still completing genuine payments?

**Status:** Interactive study UI built into `/study` (`backend/app/api/v1/study.py` + DB table `study_responses`). **No live human-subject cohort has been collected yet**; zero empirical participant cancel-rate claims are made before sessions run.

## Design
- **Between-Subjects Randomised Arms (balanced assignment):**
  - **Arm A:** No warning
  - **Arm B:** Generic Hindi warning (`चेतावनी: किसी अनजान व्यक्ति या UPI ID पर पैसे भेजने से पहले जानकारी की पुष्टि करें।`)
  - **Arm C:** **Paytm Rakshak** explained Hindi warning with specific risk reasons (`₹` amounts, `prize-claim913@okaxis`, `refund-help447@ybl`, etc.)
- **6 Scripted UPI Scenarios (Hindi):**
  1. Prize / lottery processing fee (`₹2,000`, scam)
  2. Regular monthly home rent to mother (`₹3,000`, legitimate)
  3. Wrong-transfer excess refund lure (`₹5,000`, scam)
  4. Local kirana store groceries (`₹1,200`, legitimate)
  5. Fake KYC/account-block helpline transfer (`₹8,000`, scam)
  6. First purchase from friend-recommended online boutique (`₹900`, legitimate look-alike testing false-positive friction)
- **Measures:** Scam-cancel rate (primary), genuine-continue rate (friction), decision latency (`seconds`), trust rating (`1–5`), and complaint intent (`हाँ` / `नहीं`), with 95% Wilson confidence intervals computed via `GET /api/v1/study/results`.
- **Target Sample:** 60+ anonymous participants (`P` + random 8-hex ID; zero PII or real payments). Conservative lower 95% CI bound from Arm C is designed to replace the `60%` central assumption on the Impact dashboard once data is gathered.
