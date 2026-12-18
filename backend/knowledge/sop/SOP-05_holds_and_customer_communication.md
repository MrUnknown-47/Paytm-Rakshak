# SOP-05 Holds, Releases and Customer Communication
> Synthetic demo procedure written for the Paytm Rakshak hackathon prototype. Not an official Paytm document.

## Decision tiers
ALLOW: the payment proceeds. WARN: the customer sees plain-language reasons (Hindi/English) plus safe-action guidance and chooses to cancel, pause, or continue. HOLD: the payment is paused until a human analyst reviews it. Paytm Rakshak never permanently freezes or blocks an account without human review.

## Service levels
Review HOLD cases within 15 minutes during business hours and within 60 minutes overnight. If an alert cannot be resolved quickly, notify the customer via the official app channel only.

## Communication rules
Use respectful, non-alarmist language in the customer's chosen language (Hindi or English). Explain the concrete risk signals shown on the alert. Never ask for UPI PIN, OTP, MPIN, password, CVV, or recovery codes. Never guarantee reversal of completed transactions or disclose third-party customer details.

## Releasing a hold
If the analyst confirms the payment is legitimate, mark the alert as legitimate; the pending transfer completes and the feedback label improves future threshold calibration.
