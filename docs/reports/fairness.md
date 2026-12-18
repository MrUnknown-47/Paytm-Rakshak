# Fairness report: lgbm-20261218-115609

False-positive rate (legitimate transactions flagged WARN/HOLD) by customer segment on the held-out test window.
Segments with < 200 legitimate transactions are omitted. A segment is flagged when max/min FPR > 1.25 and max FPR > 0.5%.

## division  (max/min ratio 2.09)
| group | FPR | legit n |
|---|---|---|
| Delhi NCR | 0.27% | 3307 |
| Gujarat | 0.33% | 1795 |
| Karnataka | 0.20% | 2962 |
| Maharashtra | 0.17% | 4803 |
| Tamil Nadu | 0.16% | 1878 |
| Telangana | 0.22% | 2225 |
| Uttar Pradesh | 0.17% | 2417 |
| West Bengal | 0.17% | 1784 |

## age_band  (max/min ratio 48.9)
| group | FPR | legit n |
|---|---|---|
| 18-24 | 0.06% | 7234 |
| 25-34 | 0.09% | 5485 |
| 35-44 | 0.41% | 4644 |
| 45-54 | 0.49% | 3069 |
| 55-64 | 0.00% | 397 |
| 65+ | 0.29% | 342 |

## kyc_level  (max/min ratio 4.02)
| group | FPR | legit n |
|---|---|---|
| 1 | 0.09% | 7721 |
| 2 | 0.24% | 9630 |
| 3 | 0.37% | 3820 |

## persona  (max/min ratio 40.92, ⚠ review)
| group | FPR | legit n |
|---|---|---|
| fcommerce_seller | 0.19% | 1566 |
| freelancer | 0.04% | 2584 |
| garments_worker | 0.03% | 3877 |
| professional | 0.06% | 4755 |
| remittance_receiver | 0.18% | 1108 |
| shopkeeper | 1.06% | 2914 |
| student | 0.07% | 4367 |

## tenure_bucket  (max/min ratio 1.47)
| group | FPR | legit n |
|---|---|---|
| <90d | 0.29% | 2777 |
| >=90d | 0.20% | 18394 |

Segment attributes (division, age band, KYC level, persona) are **not** model inputs; they are used only for this audit.
