# SOP-04 Structuring and AML Escalation
> Synthetic demo procedure written for the Paytm Rakshak hackathon prototype. Not an official Paytm document.

## Indicator
Structuring means splitting a large sum into several rapid payouts just below the per-transaction threshold (₹25,000 in this synthetic prototype), often on the same day at the same payout point or right after a large unverified inflow. Reason codes: R_STRUCTURING, R_HIGH_VELOCITY.

## Steps
1. List the account's payouts in the last 7 days and the payout endpoints used.
2. Check whether other accounts executed near-limit payouts at the same endpoint on the same day (coordinated structuring in the UPI relationship graph).
3. Legitimate kirana stores or merchants may settle large receipts in the evening; compare against multi-week baseline history before escalating.
4. Escalate confirmed cases to compliance for regulatory reporting. Do not tip off suspicious actors.
