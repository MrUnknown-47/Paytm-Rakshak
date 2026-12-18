# SOP-06 False Positives, Feedback and Fairness
> Synthetic demo procedure written for the Paytm Rakshak hackathon prototype. Not an official Paytm document.

## Why feedback matters
Every analyst label (fraud, legitimate, unsure) is logged in the audit trail and used for retraining and threshold calibration. Accurate labels keep false warnings low for genuine UPI users and merchants.

## Handling likely false positives
Kirana shops, social-commerce sellers, freelancers, and salaried earners can trigger unusual velocity or round amounts legitimately: festival purchases, wholesale restocking, or rent/tuition transfers. Check historical counterparty ties and merchant profile status before escalating.

## Fairness monitoring
The fairness report monitors false-positive rates across Indian regions/divisions, age bands, KYC levels, personas, and account tenure. If one segment's false-positive rate exceeds 1.25× another segment (above 0.5% FPR), the team adjusts thresholds or segment overrides in policy.yaml. Demographic fields are excluded from model features.
