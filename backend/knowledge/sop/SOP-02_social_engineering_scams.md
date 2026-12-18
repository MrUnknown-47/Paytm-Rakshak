# SOP-02 Social-Engineering Scams (Prize, Fee, Refund, Urgent Call)
> Synthetic demo procedure written for the Paytm Rakshak hackathon prototype. Not an official Paytm document.

## Common patterns
Prize or lottery scam: the victim is told they won a reward and must pay a "processing fee" or "GST" first, usually a round ₹ amount to an unfamiliar UPI handle. Wrong-transfer refund scam: a stranger sends a small bait transfer (e.g., ₹500), then calls claiming a mistake and presses for a larger "refund" (e.g., ₹5,000) to another UPI ID. Call-coached scam: the caller stays on the phone creating panic and urgency while guiding payment. Reason codes: R_ROUND_AMOUNT, R_NEW_RECIPIENT, R_RECIPIENT_HIGH_FANIN, R_REFUND_PATTERN, R_UNUSUAL_AMOUNT, R_ON_CALL.

## Customer intervention
Show the pre-payment warning in the customer's language (Hindi by default, English supported). Offer cancel, a cooling-off delay, Hindi voice caution, and a safe-action guide. Never permanently auto-block a customer's own legitimate payment; the goal is informed pause and safety.

## Analyst actions
1. If the customer cancelled after the warning, record the case as "scam averted" and review the recipient UPI handle and linked entities.
2. If money was sent, advise the customer to contact their bank/UPI dispute channel immediately and report to National Cyber Crime Helpline 1930 / cybercrime.gov.in without guaranteeing fund recovery.
3. When the recipient has many new senders in 24 hours, escalate to mule review (SOP-03).
