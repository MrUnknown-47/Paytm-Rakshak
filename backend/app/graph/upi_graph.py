"""UPI Scam Relationship Graph builder: heterogeneous investigative graph over synthetic wallets, UPI IDs, phones, URLs, QRs, incidents & campaigns.

IMPORTANT: Connections in this graph are investigative risk signals showing shared indicators or transaction flow proximity.
They are NOT proof of common ownership, collusion, or criminal activity.
"""
from __future__ import annotations

import hashlib
from typing import Any

from sqlalchemy import desc, select

from app.db.models import Alert, ScoredTransaction
from app.services.state import AppState

INVESTIGATIVE_DISCLAIMER = (
    "Investigative signal only: graph connections reflect shared UPI/device/network indicators or transaction proximity, "
    "not proof of common ownership, collusion, or criminal activity."
)

_SCENARIO_TO_CAMPAIGN = {
    "S1_ato": ("CAMP-ATO", "Night Account-Takeover Drain"),
    "S2_prize_scam": ("CAMP-PRIZE", "Prize / Processing-Fee Scam"),
    "S3_refund_scam": ("CAMP-REFUND", "Wrong-Transfer Refund Lure"),
    "S3_refund_bait": ("CAMP-REFUND", "Wrong-Transfer Refund Lure"),
    "S4_mule_forward": ("CAMP-MULE", "Money-Mule Forwarding Ring"),
    "S4_mule_cashout": ("CAMP-MULE", "Money-Mule Forwarding Ring"),
    "S5_structuring": ("CAMP-STRUCTURING", "Near-Limit Structured Payouts"),
    "S6_social_engineering": ("CAMP-SOCENG", "Live-Call Social Engineering"),
    "fake_upi_screenshot": ("CAMP-SCREENSHOT", "Fake Payment Screenshot Lure"),
    "suspicious_qr": ("CAMP-QR-PHISH", "Unverified QR & Phishing Lure"),
    "upi_collect_scam": ("CAMP-COLLECT", "Fraudulent UPI Collect Request"),
    "fake_support_impersonation": ("CAMP-IMPERSONATION", "Fake Support / KYC Impersonation"),
    "suspicious_vpa": ("CAMP-SUSP-VPA", "Suspicious VPA & URL Campaign"),
}

_REASON_TO_CAMPAIGN = {
    "R_FAKE_SCREENSHOT_CLAIM": ("CAMP-SCREENSHOT", "Fake Payment Screenshot Lure"),
    "R_SUSPICIOUS_QR": ("CAMP-QR-PHISH", "Unverified QR & Phishing Lure"),
    "R_UPI_COLLECT_SCAM": ("CAMP-COLLECT", "Fraudulent UPI Collect Request"),
    "R_FAKE_SUPPORT_IMPERSONATION": ("CAMP-IMPERSONATION", "Fake Support / KYC Impersonation"),
    "R_SUSPICIOUS_VPA": ("CAMP-SUSP-VPA", "Suspicious VPA & URL Campaign"),
    "R_ATO_COMBO": ("CAMP-ATO", "Night Account-Takeover Drain"),
    "R_MULE_NETWORK": ("CAMP-MULE", "Money-Mule Forwarding Ring"),
    "R_REFUND_PATTERN": ("CAMP-REFUND", "Wrong-Transfer Refund Lure"),
    "R_STRUCTURING": ("CAMP-STRUCTURING", "Near-Limit Structured Payouts"),
    "R_ON_CALL": ("CAMP-SOCENG", "Live-Call Social Engineering"),
}


def _synth_vpa(wallet: str) -> str:
    h = hashlib.sha1(wallet.encode()).hexdigest()[:4]
    if wallet.startswith("M"):
        return f"{wallet.lower()}.merchant@okicici"
    if wallet.startswith("A"):
        return f"{wallet.lower()}.payout@axisbank"
    return f"{wallet.lower()}-{h}@ybl"


def _infer_campaign(alert: Alert) -> tuple[str, str]:
    if alert.scenario_tag and alert.scenario_tag in _SCENARIO_TO_CAMPAIGN:
        return _SCENARIO_TO_CAMPAIGN[alert.scenario_tag]
    for code in alert.reason_codes or []:
        if code in _REASON_TO_CAMPAIGN:
            return _REASON_TO_CAMPAIGN[code]
    return ("CAMP-GENERAL", "Unclassified Suspicious Activity")


def _risk_level(score: float) -> str:
    if score >= 0.75:
        return "high"
    if score >= 0.45:
        return "medium"
    return "low"


def list_upi_entities(state: AppState, db) -> dict[str, Any]:
    """Directory of high-signal wallets, UPI IDs, campaigns, and active mule-ring entities for the Graph Explorer."""
    alerts = db.scalars(select(Alert).order_by(desc(Alert.risk_score), desc(Alert.id)).limit(80)).all()
    tx_rows = db.scalars(select(ScoredTransaction).order_by(desc(ScoredTransaction.created_at)).limit(120)).all()
    tx_by_id = {t.tx_id: (t.payload or {}) for t in tx_rows}

    entities: list[dict[str, Any]] = []
    seen: set[str] = set()
    for a in alerts:
        payload = tx_by_id.get(a.tx_id, {})
        target = a.receiver if a.tx_type != "cash_out" else a.sender
        if target in seen:
            continue
        seen.add(target)
        camp_id, camp_name = _infer_campaign(a)
        upi_id = payload.get("upi_id") or _synth_vpa(target)
        indicators = list(a.reason_codes or [])
        if payload.get("qr_id"):
            indicators.append(f"qr:{payload['qr_id']}")
        if payload.get("phishing_url"):
            indicators.append("phishing_url")
        if payload.get("phone_indicator"):
            indicators.append(payload["phone_indicator"])
        entities.append({
            "entity_id": target,
            "upi_id": upi_id,
            "decision": a.decision,
            "risk_score": round(float(a.risk_score), 3),
            "risk_level": _risk_level(float(a.risk_score)),
            "campaign_id": camp_id,
            "campaign_name": camp_name,
            "sample_alert_id": a.id,
            "amount_inr": round(float(a.amount)),
            "indicators": indicators[:5],
        })
        if len(entities) >= 16:
            break

    # Ensure active mule ring collectors are surfaced even before alerts accumulate.
    for ring in (state.data_meta.get("rings") or [])[-2:]:
        for coll in ring.get("collectors", [])[:2]:
            if coll in seen:
                continue
            seen.add(coll)
            entities.append({
                "entity_id": coll,
                "upi_id": _synth_vpa(coll),
                "decision": "WARN",
                "risk_score": 0.78,
                "risk_level": "high",
                "campaign_id": "CAMP-MULE",
                "campaign_name": f"Active Mule Ring ({ring.get('division', 'India')})",
                "sample_alert_id": None,
                "amount_inr": 0,
                "indicators": ["R_MULE_NETWORK", f"ring:{ring.get('id')}"],
            })

    return {
        "entities": entities,
        "entity_types": ["beneficiary", "customer", "upi_id", "phone", "url", "qr_code", "incident", "campaign", "agent", "merchant"],
        "disclaimer": INVESTIGATIVE_DISCLAIMER,
    }


def build_upi_graph(state: AppState, db, entity_id: str, hops: int = 2) -> dict[str, Any]:
    """Build a multi-entity UPI scam relationship graph centred on a wallet, UPI ID, alert/incident, QR, phone, URL, or campaign."""
    query = entity_id.strip()
    alerts = db.scalars(select(Alert).order_by(desc(Alert.id)).limit(300)).all()
    tx_rows = db.scalars(select(ScoredTransaction).order_by(desc(ScoredTransaction.created_at)).limit(300)).all()
    tx_by_id = {t.tx_id: (t.payload or {}) for t in tx_rows}

    matched_alerts: list[Alert] = []
    focus_wallet: str | None = None

    if query.upper().startswith("INC-"):
        try:
            aid = int(query.split("-", 1)[1])
            matched_alerts = [a for a in alerts if a.id == aid]
        except ValueError:
            matched_alerts = []
    elif query.isdigit():
        aid = int(query)
        matched_alerts = [a for a in alerts if a.id == aid]

    if matched_alerts:
        focus_wallet = matched_alerts[0].receiver if matched_alerts[0].tx_type != "cash_out" else matched_alerts[0].sender
    else:
        for a in alerts:
            payload = tx_by_id.get(a.tx_id, {})
            camp_id, _ = _infer_campaign(a)
            if query in (
                a.sender,
                a.receiver,
                payload.get("upi_id"),
                payload.get("qr_id"),
                payload.get("phishing_url"),
                payload.get("phone_indicator"),
                camp_id,
                _synth_vpa(a.receiver),
                _synth_vpa(a.sender),
            ):
                matched_alerts.append(a)
        if matched_alerts and focus_wallet is None:
            focus_wallet = matched_alerts[0].receiver if matched_alerts[0].tx_type != "cash_out" else matched_alerts[0].sender

    if focus_wallet is None:
        focus_wallet = query

    base = state.graph.subgraph(focus_wallet, hops=hops, max_nodes=48)
    node_map: dict[str, dict[str, Any]] = {}
    edge_list: list[dict[str, Any]] = []
    edge_keys: set[tuple[str, str, str]] = set()

    def add_node(nid: str, label: str, entity_type: str, risk_score: float, **extra) -> None:
        if nid in node_map:
            existing = node_map[nid]
            existing["risk_score"] = max(existing["risk_score"], round(float(risk_score), 3))
            existing["risk_level"] = _risk_level(existing["risk_score"])
            if extra.get("focus"):
                existing["focus"] = True
            return
        sc = round(float(risk_score), 3)
        node_map[nid] = {
            "id": nid,
            "label": label,
            "entity_type": entity_type,
            "kind": entity_type,
            "risk_score": sc,
            "risk_level": _risk_level(sc),
            "focus": nid == focus_wallet or nid == query,
            "community": extra.get("community", -1),
            "in_deg": extra.get("in_deg", 0),
            "comm_fanin": extra.get("comm_fanin", 0.0),
            "comm_cashout": extra.get("comm_cashout", 0.0),
            "fwd_ratio": extra.get("fwd_ratio", 0.0),
            "indicators": extra.get("indicators", []),
        }

    def add_edge(src: str, dst: str, relation: str, shared_indicator: str, confidence: float, count: int = 1, amount: float = 0.0) -> None:
        k = (src, dst, relation)
        if k in edge_keys:
            return
        edge_keys.add(k)
        edge_list.append({
            "source": src,
            "target": dst,
            "relation": relation,
            "type": relation,
            "shared_indicator": shared_indicator,
            "confidence": round(min(0.99, max(0.15, float(confidence))), 2),
            "count": int(count),
            "amount": round(float(amount), 2),
        })

    # Seed with physical transaction graph nodes/edges.
    wallet_ids = {n["id"] for n in base["nodes"]}
    for n in base["nodes"]:
        nid = n["id"]
        in_deg = int(n.get("in_deg", 0))
        fwd = float(n.get("fwd_ratio", 0.0))
        c_fanin = float(n.get("comm_fanin", 0.0))
        heuristic_risk = min(0.95, 0.18 + (0.35 if c_fanin >= 1.5 else 0.0) + (0.25 if fwd >= 0.7 else 0.0) + min(0.2, in_deg * 0.02))
        etype = {"agent": "agent", "merchant": "merchant", "enterprise": "beneficiary"}.get(n.get("kind", "customer"), "beneficiary" if in_deg >= 4 else "customer")
        if nid == focus_wallet and etype == "customer" and in_deg >= 2:
            etype = "beneficiary"
        prof = state.customer_profile(nid)
        lbl = f"{prof['name']} ({nid})" if prof.get("name") else nid
        add_node(
            nid,
            lbl,
            etype,
            heuristic_risk,
            focus=(nid == focus_wallet),
            community=n.get("community", -1),
            in_deg=in_deg,
            comm_fanin=c_fanin,
            comm_cashout=float(n.get("comm_cashout", 0.0)),
            fwd_ratio=fwd,
            indicators=[f"in_deg:{in_deg}"] if in_deg else [],
        )

    for e in base["edges"]:
        conf = 0.55 + (0.25 if e["count"] >= 2 else 0.0) + (0.15 if e["amount"] >= 3000 else 0.0)
        add_edge(e["source"], e["target"], e.get("type", "payment"), f"₹{e['amount']:,.0f} ({e['count']} tx)", conf, e["count"], e["amount"])

    # Attach incident, VPA, phone, QR, URL, and campaign context from alerts touching the subgraph.
    sub_alerts = [a for a in alerts if a.sender in wallet_ids or a.receiver in wallet_ids or a in matched_alerts]
    incidents: list[dict[str, Any]] = []
    shared_indicators: list[dict[str, Any]] = []

    for a in sub_alerts[:12]:
        payload = tx_by_id.get(a.tx_id, {})
        target = a.receiver if a.tx_type != "cash_out" else a.sender
        if target not in node_map:
            add_node(target, target, "beneficiary", float(a.risk_score))
        if a.sender not in node_map:
            add_node(a.sender, a.sender, "customer", 0.35)

        add_edge(a.sender, a.receiver, "payment", f"{a.decision} · ₹{a.amount:,.0f}", float(a.risk_score), 1, float(a.amount))

        inc_id = f"INC-{a.id}"
        add_node(inc_id, f"Incident #{a.id} ({a.decision})", "incident", float(a.risk_score), indicators=list(a.reason_codes or []))
        add_edge(target, inc_id, "reported_in", ", ".join((a.reason_codes or [])[:2]) or a.decision, max(0.7, float(a.risk_score)))

        camp_id, camp_name = _infer_campaign(a)
        add_node(camp_id, camp_name, "campaign", max(0.72, float(a.risk_score)), indicators=[camp_id])
        add_edge(inc_id, camp_id, "matches_campaign", camp_id, max(0.68, float(a.risk_score)))

        upi_id = payload.get("upi_id") or _synth_vpa(target)
        upi_node = f"upi:{upi_id}"
        add_node(upi_node, upi_id, "upi_id", max(0.6, float(a.risk_score)), indicators=["vpa"])
        add_edge(target, upi_node, "uses_upi_id", upi_id, 0.92 if payload.get("upi_id") else 0.72)

        prof = state.customer_profile(target)
        phone_val = payload.get("phone_indicator") or (
            state.customers.loc[target]["phone"] if state.customers is not None and target in state.customers.index else None
        )
        if phone_val:
            ph_node = f"phone:{phone_val}"
            add_node(ph_node, str(phone_val), "phone", max(0.55, float(a.risk_score)), indicators=["synthetic_phone"])
            add_edge(target, ph_node, "linked_phone", str(phone_val), 0.78 if payload.get("phone_indicator") else 0.62)

        if payload.get("qr_id"):
            qr_node = f"qr:{payload['qr_id']}"
            add_node(qr_node, str(payload["qr_id"]), "qr_code", 0.86, indicators=["R_SUSPICIOUS_QR"])
            add_edge(upi_node, qr_node, "linked_qr", "unverified_qr", 0.90)
            shared_indicators.append({"type": "qr_code", "value": str(payload["qr_id"]), "confidence": 0.90, "entity": upi_id})

        if payload.get("phishing_url"):
            url_node = f"url:{payload['phishing_url']}"
            add_node(url_node, str(payload["phishing_url"]), "url", 0.88, indicators=["R_PHISHING_URL_LINKED"])
            add_edge(upi_node, url_node, "linked_url", "external_claim_url", 0.88)
            shared_indicators.append({"type": "url", "value": str(payload["phishing_url"]), "confidence": 0.88, "entity": upi_id})

        if a.reason_codes:
            shared_indicators.append({"type": "upi_id", "value": upi_id, "confidence": round(float(a.risk_score), 2), "entity": target})

        incidents.append({
            "alert_id": a.id,
            "tx_id": a.tx_id,
            "decision": a.decision,
            "status": a.status,
            "amount_inr": round(float(a.amount)),
            "risk_score": round(float(a.risk_score), 3),
            "campaign": camp_name,
            "upi_id": upi_id,
            "reason_codes": list(a.reason_codes or []),
            "tx_ts": a.tx_ts,
        })

    # Always attach the focus wallet's synthetic VPA if no alert touched it yet (e.g., quiet/fresh account).
    if focus_wallet in node_map and not any(n["entity_type"] == "upi_id" for n in node_map.values()):
        vpa = _synth_vpa(focus_wallet)
        add_node(f"upi:{vpa}", vpa, "upi_id", node_map[focus_wallet]["risk_score"])
        add_edge(focus_wallet, f"upi:{vpa}", "uses_upi_id", vpa, 0.70)

    # Deduplicate shared indicators summary.
    uniq_indicators: list[dict[str, Any]] = []
    seen_ind: set[tuple[str, str]] = set()
    for item in shared_indicators:
        k = (item["type"], item["value"])
        if k not in seen_ind:
            seen_ind.add(k)
            uniq_indicators.append(item)

    return {
        "entity": query,
        "focus_wallet": focus_wallet,
        "hops": hops,
        "nodes": list(node_map.values()),
        "edges": edge_list,
        "incidents": incidents,
        "shared_indicators": uniq_indicators[:12],
        "snapshot": base.get("snapshot"),
        "disclaimer": INVESTIGATIVE_DISCLAIMER,
    }
