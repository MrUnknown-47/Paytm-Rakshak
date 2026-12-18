# SOP-07 Indian UPI Fraud Vectors (Fake Screenshots, QR, Collect, Support Impersonation, VPAs)
> Synthetic demo procedure written for the Paytm Rakshak hackathon prototype. Not an official Paytm document.

## Covered UPI attack patterns
1. Fake UPI payment screenshot (`R_FAKE_SCREENSHOT_CLAIM`): Payee/caller sends an edited screenshot claiming excess credit and asks for immediate refund, when no actual credit exists in ledger/bank statement.
2. Suspicious QR code (`R_SUSPICIOUS_QR`): Unverified QR code shared over chat/SMS claiming cashback, OLX advance, or refund; scanning a QR debits money and never credits it.
3. Fraudulent UPI Collect request (`R_UPI_COLLECT_SCAM`): Incoming collect request from an unfamiliar UPI handle urging UPI PIN entry to "receive" funds or claim a refund.
4. Fake customer support / KYC impersonation (`R_FAKE_SUPPORT_IMPERSONATION`): Caller impersonates bank/UPI support helpline claiming account blockage or KYC expiry and asking for a test payment, remote-access app, OTP, or UPI PIN.
5. Suspicious VPA & phishing URL (`R_SUSPICIOUS_VPA`, `R_PHISHING_URL_LINKED`): Handle contains lure tokens (prize, lottery, kyc, refund, support, cashback) or links to an unverified external payment URL.

## Investigation & customer guidance
1. Check `upi_context` (`payment_rail`, `upi_id`, `qr_id`, `qr_verified`, `phishing_url`, `phone_indicator`) and link shared indicators in the UPI Scam Relationship Graph.
2. Confirm in ledger history whether any claimed inbound credit actually settled before evaluating refund claims.
3. Never treat a graph connection as proof of ownership or guilt; use it to identify related alerts, campaigns, and mule payout endpoints.
4. Direct affected customers to the Post-Fraud Response Assistant to compile their chronological summary and contact their bank/UPI dispute desk, 1930, and cybercrime.gov.in without guaranteeing money recovery.
