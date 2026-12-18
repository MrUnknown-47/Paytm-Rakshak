"""Guided Post-Fraud Response Assistant for affected UPI users.

Safety & compliance invariants:
- NEVER requests, accepts, logs, or stores OTPs, UPI PINs, MPINs, CVVs, passwords, or recovery codes.
- Explicitly blocks and warns if credential-like input is accidentally pasted into the narrative.
- Organizes user-supplied evidence into a chronological summary and action guide.
- Explicitly does NOT guarantee that a completed UPI transfer can be reversed or recovered.
"""
from __future__ import annotations

import re
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from app.core.security import Principal, require_roles

router = APIRouter(prefix="/response", tags=["post-fraud response"])

_SENSITIVE_PATTERN = re.compile(
    r"\b(?:otp|upi\s*pin|m\s*pin|pin|cvv|password|passcode|recovery\s*code)\b\s*(?:is|was|:|=|-)?\s*[A-Za-z0-9]{3,16}",
    re.IGNORECASE,
)

SECURITY_REMINDER_EN = (
    "Never share your OTP, UPI PIN, MPIN, CVV, password, or recovery codes with anyone — including callers claiming to be "
    "bank staff, UPI support, police, or cybercrime recovery agents. Do not install remote screen-sharing apps (AnyDesk, TeamViewer, etc.)."
)
SECURITY_REMINDER_HI = (
    "कभी भी अपना OTP, UPI PIN, MPIN, CVV, पासवर्ड या रिकवरी कोड किसी के साथ साझा न करें — चाहे कॉल करने वाला व्यक्ति "
    "खुद को बैंक, UPI सपोर्ट, पुलिस या रिकवरी एजेंट क्यों न बताए। किसी के कहने पर स्क्रीन-शेयरिंग ऐप इंस्टॉल न करें।"
)

RECOVERY_DISCLAIMER_EN = (
    "Important disclaimer: Paytm Rakshak helps organize your incident timeline and official reporting checklist, "
    "but neither Paytm Rakshak nor any automated tool can guarantee that a payment will be reversed or recovered."
)
RECOVERY_DISCLAIMER_HI = (
    "महत्वपूर्ण अस्वीकरण: Paytm Rakshak केवल आपकी घटना की समय-रेखा और शिकायत चेकलिस्ट व्यवस्थित करने में मदद करता है; "
    "कोई भी स्वचालित प्रणाली यह गारंटी नहीं दे सकती कि भेजा गया पैसा वापस मिलेगा या लेन-देन रिवर्स होगा।"
)

INCIDENT_CATALOG = [
    {"key": "fake_upi_screenshot", "en": "Fake UPI payment screenshot", "hi": "फ़र्ज़ी UPI पेमेंट स्क्रीनशॉट"},
    {"key": "suspicious_qr", "en": "Suspicious QR code scam", "hi": "संदिग्ध QR कोड धोखाधड़ी"},
    {"key": "upi_collect_scam", "en": "Fraudulent UPI collect request", "hi": "फ़र्ज़ी UPI कलेक्ट रिक्वेस्ट"},
    {"key": "fake_support_impersonation", "en": "Fake customer support / KYC impersonation", "hi": "फ़र्ज़ी कस्टमर सपोर्ट / KYC धमकी"},
    {"key": "refund_scam", "en": "Wrong-transfer refund scam", "hi": "गलत ट्रांसफ़र रिफ़ंड घोटाला"},
    {"key": "prize_scam", "en": "Prize / lottery fee scam", "hi": "इनाम या लॉटरी फ़ीस घोटाला"},
    {"key": "suspicious_vpa", "en": "Suspicious UPI ID / phishing link", "hi": "संदिग्ध UPI ID / फ़िशिंग लिंक"},
    {"key": "account_takeover", "en": "Account takeover / unauthorized access", "hi": "अकाउंट टेकओवर / अनधिकृत लेन-देन"},
    {"key": "social_engineering", "en": "Social-engineering phone call pressure", "hi": "फ़ोन कॉल पर दबाव (सोशल इंजीनियरिंग)"},
    {"key": "money_mule", "en": "Suspicious mule / intermediary transfer", "hi": "संदिग्ध म्यूल / मध्यस्थ खाता लेन-देन"},
    {"key": "other", "en": "Other UPI incident", "hi": "अन्य UPI घटना"},
]


class PostFraudGuideRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    incident_type: str = Field(min_length=2, max_length=64)
    language: Literal["en", "hi"] = "hi"
    amount_inr: float = Field(gt=0, le=10_000_000)
    occurred_at: str = Field(default="Recently / Today", min_length=2, max_length=80)
    counterparty_vpa_or_name: str = Field(default="", max_length=120)
    utr_or_tx_ref: str = Field(default="", max_length=80)
    bank_or_app_used: str = Field(default="UPI app", max_length=80)
    phone_or_link_seen: str = Field(default="", max_length=200)
    credentials_shared: bool = False
    what_happened: str = Field(min_length=10, max_length=1500)
    evidence_items: list[str] = Field(default_factory=list, max_length=15)


@router.get("/guide")
def response_reference(p: Principal = Depends(require_roles("customer", "analyst"))) -> dict:
    return {
        "incident_types": INCIDENT_CATALOG,
        "never_share_credentials": ["OTP", "UPI PIN", "MPIN", "CVV", "App Password", "Recovery Codes"],
        "official_india_channels": [
            {"channel": "National Cyber Crime Helpline", "detail": "Call 1930 (24×7) immediately with UTR/TXN ID"},
            {"channel": "National Cyber Crime Reporting Portal", "detail": "File complaint at https://cybercrime.gov.in"},
            {"channel": "Issuing Bank & UPI App Grievance", "detail": "Raise a transaction dispute via official bank/app Help section"},
        ],
        "security_reminder": {"en": SECURITY_REMINDER_EN, "hi": SECURITY_REMINDER_HI},
        "disclaimer": {"en": RECOVERY_DISCLAIMER_EN, "hi": RECOVERY_DISCLAIMER_HI},
    }


@router.post("/guide")
def generate_post_fraud_guide(body: PostFraudGuideRequest,
                              p: Principal = Depends(require_roles("customer", "analyst"))) -> dict:
    for field_name, val in (
        ("what_happened", body.what_happened),
        ("utr_or_tx_ref", body.utr_or_tx_ref),
        ("counterparty_vpa_or_name", body.counterparty_vpa_or_name),
        ("phone_or_link_seen", body.phone_or_link_seen),
    ):
        if val and _SENSITIVE_PATTERN.search(val):
            raise HTTPException(
                422,
                f"Sensitive credential pattern detected in '{field_name}'. "
                "Never submit OTP, UPI PIN, MPIN, CVV, passwords, or recovery codes.",
            )

    cat = next((c for c in INCIDENT_CATALOG if c["key"] == body.incident_type), INCIDENT_CATALOG[-1])
    hi = body.language == "hi"
    amt_str = f"₹{body.amount_inr:,.0f}"
    vpa = body.counterparty_vpa_or_name.strip() or ("अज्ञात प्राप्तकर्ता" if hi else "Unverified recipient")
    utr = body.utr_or_tx_ref.strip() or ("उपलब्ध नहीं (बैंक स्टेटमेंट से जोड़ें)" if hi else "Not yet added (check bank SMS/statement)")

    timeline = [
        {"step": 1, "stage": "Trigger / Contact" if not hi else "संपर्क और शुरुआत",
         "detail": (f"संदिग्ध संपर्क/संकेत: {body.phone_or_link_seen.strip()}" if body.phone_or_link_seen.strip()
                    else "विवरण के अनुसार संदिग्ध भुगतान अनुरोध या झांसा मिला।")
         if hi else (f"Reported indicator/link: {body.phone_or_link_seen.strip()}" if body.phone_or_link_seen.strip()
                     else "Suspicious request or social-engineering lure received as described.")},
        {"step": 2, "stage": "Transaction Event" if not hi else "लेन-देन विवरण",
         "detail": f"{body.occurred_at.strip()} पर {body.bank_or_app_used.strip()} के माध्यम से {amt_str} का लेन-देन ({vpa})।"
         if hi else f"{amt_str} transaction via {body.bank_or_app_used.strip()} around {body.occurred_at.strip()} involving {vpa}."},
        {"step": 3, "stage": "User Narrative" if not hi else "घटना का सारांश",
         "detail": body.what_happened.strip()},
        {"step": 4, "stage": "Evidence & Follow-up" if not hi else "साक्ष्य व अगली कार्रवाई",
         "detail": f"UTR / रेफ़रेंस: {utr} · बैंक विवाद, 1930 हेल्पलाइन और cybercrime.gov.in पर रिपोर्टिंग की तैयारी।"
         if hi else f"UTR / Reference: {utr} · Prepared for bank dispute, 1930 helpline, and cybercrime.gov.in reporting."},
    ]

    needed_evidence = [
        {"item": "UTR / UPI Transaction ID (12-digit)", "collected": bool(body.utr_or_tx_ref.strip()), "value": utr},
        {"item": "Recipient UPI ID / VPA / Merchant Name", "collected": bool(body.counterparty_vpa_or_name.strip()), "value": vpa},
        {"item": "Amount & Timestamp", "collected": True, "value": f"{amt_str} · {body.occurred_at.strip()}"},
        {"item": "Suspicious Phone Number / SMS / URL / QR screenshot",
         "collected": bool(body.phone_or_link_seen.strip() or body.evidence_items),
         "value": body.phone_or_link_seen.strip() or (", ".join(body.evidence_items) if body.evidence_items else "Gather screenshots before deleting chats")},
    ]

    actions = [
        {"priority": "P1 · Immediate",
         "title": "अपने बैंक और आधिकारिक UPI ऐप में विवाद दर्ज करें" if hi else "Contact your bank and official UPI app dispute desk immediately",
         "detail": f"केवल आधिकारिक {body.bank_or_app_used} ऐप या बैंक की सत्यापित हेल्पलाइन से लेन-देन विवाद (UTR: {utr}) दर्ज करें।"
         if hi else f"Raise an unauthorized/fraud dispute with UTR {utr} inside the official {body.bank_or_app_used} app or your bank's verified toll-free number."},
        {"priority": "P1 · Immediate",
         "title": "राष्ट्रीय साइबर क्राइम हेल्पलाइन 1930 और cybercrime.gov.in पर शिकायत करें" if hi else "Report on National Cyber Crime Helpline 1930 & cybercrime.gov.in",
         "detail": "घटना के तुरंत बाद 1930 पर कॉल करें और नीचे दिया गया समय-क्रम सारांश cybercrime.gov.in पर अपलोड करें।"
         if hi else "Call 1930 promptly and attach your chronological summary and screenshots on cybercrime.gov.in."},
    ]
    if body.credentials_shared:
        actions.insert(0, {
            "priority": "P0 · Urgent Security",
            "title": "UPI PIN / नेटबैंकिंग पासवर्ड तुरंत बदलें और रिमोट ऐप हटाएं" if hi else "Reset UPI PIN / banking password via official app & remove screen-share apps",
            "detail": "यदि कॉल/लिंक के दौरान स्क्रीन-शेयरिंग ऐप इंस्टॉल हुआ है तो उसे तुरंत हटाएं, मोबाइल डेटा बंद करके जांचें और अपने आधिकारिक बैंकिंग ऐप से पासकोड बदलें।"
            if hi else "Uninstall any unknown remote screen-sharing app, run a security check, and change your UPI PIN/passcode directly inside your official bank app.",
        })
    actions.append({
        "priority": "P2 · Preserve Proof",
        "title": "कॉल लॉग, चैट स्क्रीनशॉट और बैंक SMS सुरक्षित रखें" if hi else "Preserve call logs, chat screenshots, QR image, and bank SMS alerts",
        "detail": "कृपया OTP/UPI PIN के बिना केवल लेन-देन व चैट के साक्ष्य सुरक्षित रखें।"
        if hi else "Save transaction SMS, chat logs, caller IDs, and QR screenshots without recording or sharing OTPs/PINs.",
    })

    if hi:
        brief = "\n".join([
            f"घटना सारांश ({cat['hi']})",
            f"- राशि: {amt_str} | समय: {body.occurred_at.strip()}",
            f"- ऐप / माध्यम: {body.bank_or_app_used.strip()} | UTR/संदर्भ: {utr}",
            f"- प्राप्तकर्ता UPI ID / विवरण: {vpa}",
            f"- संदिग्ध फ़ोन / लिंक: {body.phone_or_link_seen.strip() or 'नहीं जोड़ा गया'}",
            f"- घटना विवरण: {body.what_happened.strip()}",
            f"- क्रेडेंशियल जोखिम: {'हाँ (तुरंत PIN/पासवर्ड सुरक्षा कार्रवाई आवश्यक)' if body.credentials_shared else 'नहीं बताया गया'}",
            "",
            SECURITY_REMINDER_HI,
            RECOVERY_DISCLAIMER_HI,
        ])
    else:
        brief = "\n".join([
            f"Incident Chronological Summary ({cat['en']})",
            f"- Amount: {amt_str} | Approximate Time: {body.occurred_at.strip()}",
            f"- App / Bank: {body.bank_or_app_used.strip()} | UTR / Reference: {utr}",
            f"- Counterparty UPI ID / Name: {vpa}",
            f"- Suspicious Phone / Link / QR: {body.phone_or_link_seen.strip() or 'Not provided'}",
            f"- What Happened: {body.what_happened.strip()}",
            f"- Credentials Potentially Exposed: {'Yes — secure bank/UPI credentials immediately' if body.credentials_shared else 'Not reported'}",
            "",
            SECURITY_REMINDER_EN,
            RECOVERY_DISCLAIMER_EN,
        ])

    return {
        "incident_type": cat,
        "language": body.language,
        "chronological_summary": timeline,
        "organized_evidence": needed_evidence,
        "next_steps": actions,
        "incident_brief_text": brief,
        "security_reminder": SECURITY_REMINDER_HI if hi else SECURITY_REMINDER_EN,
        "security_reminder_bilingual": {"en": SECURITY_REMINDER_EN, "hi": SECURITY_REMINDER_HI},
        "disclaimer": RECOVERY_DISCLAIMER_HI if hi else RECOVERY_DISCLAIMER_EN,
        "disclaimer_bilingual": {"en": RECOVERY_DISCLAIMER_EN, "hi": RECOVERY_DISCLAIMER_HI},
        "never_request_credentials": True,
        "stored_in_db": False,
    }
