# SOP-01 Account Takeover (ATO) Response
> Synthetic demo procedure written for the Paytm Rakshak hackathon prototype. Not an official Paytm document.

## Indicators
Account takeover usually follows a SIM swap or SIM replacement request, a UPI PIN/app passcode reset, and a login from a device never seen on the account. The attacker then drains the balance quickly, often at night or from another city geo-cell, to unfamiliar UPI handles. Reason codes: R_ATO_COMBO, R_SIM_SWAP_RECENT, R_PASSWORD_RESET_RECENT, R_NEW_DEVICE, R_UNUSUAL_HOUR, R_LOCATION_CHANGE.

## Immediate actions
1. Keep the transaction on HOLD. Do not release funds until the customer is verified.
2. Temporarily restrict outgoing UPI transfers from the account (24 h) and invalidate active sessions.
3. Call the customer on their registered alternate contact, not on the swapped SIM.
4. Verify identity with KYC questions; never ask for the UPI PIN, OTP, password, or recovery code.

## Resolution
If the customer confirms they did not initiate the transfer, mark the alert as fraud, keep the restriction, and advise reporting SIM-swap fraud to the telecom carrier, the issuing bank, 1930, and cybercrime.gov.in. Flag every recipient UPI handle/account for mule review (SOP-03). If the customer confirms the transfer was genuine (e.g., bought a new phone), mark legitimate and release the hold.
