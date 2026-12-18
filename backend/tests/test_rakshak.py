"""Paytm Rakshak adaptation test suite: Hindi i18n, 10 Indian UPI fraud scenarios, UPI graph, grounded Q&A, post-fraud guide."""
from __future__ import annotations

import pytest

from app.explain.reason_codes import customer_message, messages, render_reason


def _customer(client, customer_h, persona: str = "professional") -> dict:
    custs = client.get("/api/v1/simulator/customers", headers=customer_h).json()
    return next((c for c in custs if c["persona"] == persona), custs[0])


def test_hindi_translations_complete_and_free_of_bangla():
    catalog = messages()
    sample_feats = {
        "r_new_senders_24h": 9,
        "amount_ratio": 4.2,
        "hrs_since_sim_swap": 2.0,
        "hrs_since_pwd_reset": 0.5,
        "r_tenure_days": 5,
        "s_mins_since_inflow": 12,
        "s_out_cnt_1h": 4,
        "a_new_customers_1h": 4,
    }
    for code, entry in catalog["reasons"].items():
        assert "en" in entry and "hi" in entry, f"{code} must provide en and hi"
        assert "bn" not in entry, f"{code} must remove bn"
        hi_txt = render_reason(code, sample_feats, "hi")
        en_txt = render_reason(code, sample_feats, "en")
        assert any("\u0900" <= ch <= "\u097f" for ch in hi_txt), f"{code} Hindi must use Devanagari"
        assert not any("\u0980" <= ch <= "\u09ff" for ch in hi_txt + en_txt), f"{code} leaked Bangla script"
        assert "upay" not in (hi_txt + en_txt).lower() and "shurokkha" not in (hi_txt + en_txt).lower()

    for decision in ("ALLOW", "WARN", "HOLD"):
        msg = customer_message(decision, ["R_SUSPICIOUS_QR"], sample_feats)
        assert set(msg) == {"en", "hi"}
        assert any("\u0900" <= ch <= "\u097f" for ch in msg["hi"]["title"])


@pytest.mark.parametrize("scenario", [
    "fake_upi_screenshot",
    "suspicious_qr",
    "upi_collect_scam",
    "fake_support_impersonation",
    "refund_scam",
    "prize_scam",
    "suspicious_vpa",
    "account_takeover",
    "on_call_scam",
    "agent_cashout",
    "structuring",
])
def test_all_indian_upi_fraud_scenarios_flagged(client, customer_h, scenario):
    cust = _customer(client, customer_h, "student")
    prep = client.post("/api/v1/simulator/scenarios/run", headers=customer_h, json={"customer_id": cust["id"], "scenario": scenario})
    assert prep.status_code == 200, prep.text
    scored = client.post("/api/v1/score", headers=customer_h, json=prep.json()["transaction"]).json()
    assert scored["decision"] in ("WARN", "HOLD"), (scenario, scored)
    assert scored["reason_codes"], f"{scenario} must explain why it was flagged"
    assert scored["customer_message"]["hi"]["reasons"]
    assert scored["customer_message"]["en"]["reasons"]


def test_decision_consistency_on_repeated_upi_collect_request(client, customer_h):
    cust = _customer(client, customer_h, "professional")
    body = {
        "tx_id": "CONSISTENCY-UPI-1",
        "type": "send_money",
        "payment_rail": "upi_collect",
        "upi_id": "cashback-approve309@ybl",
        "amount": 6000,
        "sender": cust["id"],
        "receiver": "C00099",
        "on_call": True,
    }
    first = client.post("/api/v1/score", headers=customer_h, json=body).json()
    second = client.post("/api/v1/score", headers=customer_h, json=body).json()
    assert second.get("idempotent_replay") is True
    assert first["decision"] == second["decision"] and first["reason_codes"] == second["reason_codes"]


def test_upi_scam_relationship_graph_and_disclaimer(client, customer_h, analyst_h):
    cust = _customer(client, customer_h, "student")
    prep = client.post("/api/v1/simulator/scenarios/run", headers=customer_h, json={"customer_id": cust["id"], "scenario": "suspicious_qr"}).json()
    scored = client.post("/api/v1/score", headers=customer_h, json=prep["transaction"]).json()
    assert scored["decision"] in ("WARN", "HOLD")

    directory = client.get("/api/v1/graph/upi", headers=analyst_h)
    assert directory.status_code == 200
    dir_body = directory.json()
    assert dir_body["entities"] and "not proof" in dir_body["disclaimer"].lower()

    graph = client.get("/api/v1/graph/upi/QR-UNV-8841", headers=analyst_h).json()
    node_types = {n["entity_type"] for n in graph["nodes"]}
    assert {"upi_id", "qr_code", "url", "incident", "campaign"} <= node_types
    assert any(e.get("confidence", 0) > 0 for e in graph["edges"])
    assert "investigative" in graph["disclaimer"].lower() and "not proof" in graph["disclaimer"].lower()


@pytest.mark.parametrize("question", [
    "Why was this payment flagged?",
    "Which indicators contributed to the risk?",
    "Are there related suspicious incidents?",
    "What evidence is available?",
    "What should an analyst investigate next?",
])
def test_ai_copilot_grounded_investigation_questions(client, analyst_h, question):
    alerts = client.get("/api/v1/alerts?size=3", headers=analyst_h).json()["items"]
    assert alerts
    aid = alerts[0]["id"]
    r = client.post("/api/v1/copilot/chat", headers=analyst_h, json={
        "message": question, "history": [], "page_context": f"/analyst/cases/{aid}", "alert_id": aid,
    })
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["answer"] and body["citations"]


def test_post_fraud_response_assistant_security_and_non_guarantee(client, customer_h):
    ref = client.get("/api/v1/response/guide", headers=customer_h)
    assert ref.status_code == 200 and len(ref.json()["incident_types"]) >= 10

    ok = client.post("/api/v1/response/guide", headers=customer_h, json={
        "incident_type": "upi_collect_scam",
        "language": "hi",
        "amount_inr": 5000,
        "occurred_at": "Today 3:15 PM IST",
        "counterparty_vpa_or_name": "cashback-approve@ybl",
        "utr_or_tx_ref": "635219001234",
        "bank_or_app_used": "UPI App",
        "phone_or_link_seen": "SYN-919800001122",
        "credentials_shared": False,
        "what_happened": "Caller posed as prize support and pressured me to approve a collect request.",
    })
    assert ok.status_code == 200, ok.text
    data = ok.json()
    assert data["stored_in_db"] is False and data["never_request_credentials"] is True
    assert len(data["chronological_summary"]) == 4
    assert "otp" in data["security_reminder"].lower() and "pin" in data["security_reminder"].lower()
    assert "गारंटी" in data["disclaimer"] and "guarantee" in data["disclaimer_bilingual"]["en"].lower()

    # Reject pasted OTP / UPI PIN or extra credential fields.
    pasted_pin = client.post("/api/v1/response/guide", headers=customer_h, json={
        "incident_type": "upi_collect_scam",
        "language": "en",
        "amount_inr": 1000,
        "what_happened": "They tricked me because my UPI PIN is 4829 and OTP 991234 arrived.",
    })
    assert pasted_pin.status_code == 422

    extra_field = client.post("/api/v1/response/guide", headers=customer_h, json={
        "incident_type": "other",
        "language": "en",
        "amount_inr": 1000,
        "what_happened": "Someone asked me to verify my account urgently.",
        "otp": "123456",
    })
    assert extra_field.status_code == 422
