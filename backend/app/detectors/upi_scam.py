"""Indian UPI scam-pattern detector (fake screenshots, suspicious QR, collect requests, support impersonation, VPAs, phishing URLs)."""
from __future__ import annotations

import re

from app.detectors.base import DetectorDeps, ScoringContext, Signal

_SUSPICIOUS_VPA_RE = re.compile(
    r"(prize|lottery|reward|refund|kyc|support|helpline|verify|cashback|bonus|claim|lucky|care|refunddesk|winner)",
    re.IGNORECASE,
)


def is_suspicious_vpa(upi_id: str | None) -> bool:
    return bool(upi_id and _SUSPICIOUS_VPA_RE.search(upi_id))


class UpiScamDetector:
    """Evaluates UPI-specific social-engineering, QR, collect, and phishing signals without altering the core ML schema."""

    name = "upi_scam"

    def __init__(self, deps: DetectorDeps) -> None:
        self.deps = deps

    def score(self, ctx: ScoringContext) -> Signal:
        f = ctx.features
        reasons: list[str] = []
        score = 0.0
        parts: dict[str, object] = {}

        if f.get("support_impersonation") == 1:
            score += 0.72 + (0.18 if f.get("on_call") == 1 else 0.0)
            reasons.append("R_FAKE_SUPPORT_IMPERSONATION")
            parts["support_impersonation"] = True

        if f.get("upi_collect_scam") == 1:
            score += 0.65 + (0.20 if f.get("on_call") == 1 else 0.0)
            reasons.append("R_UPI_COLLECT_SCAM")
            parts["upi_collect_scam"] = True

        if f.get("suspicious_qr") == 1:
            score += 0.68
            reasons.append("R_SUSPICIOUS_QR")
            parts["suspicious_qr"] = True

        if f.get("screenshot_claimed") == 1:
            score += 0.65
            reasons.append("R_FAKE_SCREENSHOT_CLAIM")
            parts["screenshot_claimed"] = True

        if f.get("phishing_url_present") == 1:
            score += 0.45
            reasons.append("R_PHISHING_URL_LINKED")
            parts["phishing_url_present"] = True

        if f.get("suspicious_vpa") == 1:
            score += 0.35 + (0.30 if f.get("is_new_recipient") == 1 else 0.0)
            reasons.append("R_SUSPICIOUS_VPA")
            parts["suspicious_vpa"] = True

        if f.get("on_call") == 1 and f.get("is_new_recipient") == 1 and "R_ON_CALL" not in reasons:
            reasons.append("R_ON_CALL")
            score += 0.25

        if f.get("is_new_recipient") == 1 and "R_NEW_RECIPIENT" not in reasons and reasons:
            reasons.append("R_NEW_RECIPIENT")

        score = round(min(0.96, score), 5)
        if parts:
            parts["payment_rail"] = ctx.tx.get("payment_rail") or "upi_p2p"
            if ctx.tx.get("upi_id"):
                parts["upi_id"] = ctx.tx.get("upi_id")
            if ctx.tx.get("qr_id"):
                parts["qr_id"] = ctx.tx.get("qr_id")
            if ctx.tx.get("phishing_url"):
                parts["phishing_url"] = ctx.tx.get("phishing_url")
            if ctx.tx.get("phone_indicator"):
                parts["phone_indicator"] = ctx.tx.get("phone_indicator")

        return Signal(detector=self.name, score=score, reason_codes=reasons, details=parts)
