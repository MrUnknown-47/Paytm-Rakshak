# SOP-03 Money-Mule Network Review
> Synthetic demo procedure written for the Paytm Rakshak hackathon prototype. Not an official Paytm document.

## What a mule ring looks like
Collector accounts/UPI handles receive money from many unrelated senders (high fan-in), forward it within minutes to intermediate accounts, which cash out rapidly at payout points. Mule accounts can be newly opened or older accounts that were rented or compromised. Reason codes: R_MULE_NETWORK, R_RAPID_FORWARDING, R_RAPID_CASHOUT_AFTER_INFLOW, R_YOUNG_RECIPIENT_ACCOUNT, R_AGENT_FRESH_CASHOUT, R_AGENT_VELOCITY.

## Review steps
1. Open the UPI Scam Relationship Graph (2-hop neighbourhood, shared VPAs, phones, URLs, QRs, and incidents). Remember: graph links are investigative signals, not proof of common ownership or criminal activity.
2. Check community fan-in (external senders per member) and cash-out ratio. Values above 1.5 senders per member with more than 80% cashed out are strong investigative signals.
3. Identify repeated payout points or shared beneficiary indicators involved across incidents.
4. Distinguish legitimate high fan-in accounts (kirana shops, social-commerce sellers): they show steady customer flows, longer tenure, and do not rapidly forward net inflows to unrelated personal wallets.

## Actions
Place temporary outgoing holds only after human verification on confirmed mule accounts, alert settlement/risk operations, and prepare a suspicious activity package for compliance review. All restrictions require human approval.
