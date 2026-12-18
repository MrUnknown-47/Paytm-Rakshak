"""Customer UPI simulator: synthetic demo users and one-click Indian UPI fraud scenarios.

Scenarios prepare realistic context (e.g., SIM swap, suspicious QR, collect request,
bait transfer) and return the transfer to score through the real /score pipeline.
All UPI IDs, phones, QR identifiers, and URLs are synthetic.
"""
from __future__ import annotations

import zlib

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.deps import state_dep
from app.core.security import Principal, require_roles
from app.features.engine import DAY, HOUR
from app.services.scoring import ingest_committed
from app.services.state import AppState

router = APIRouter(prefix="/simulator", tags=["simulator"])

SCENARIOS = [
    {"key": "normal_contact", "title": "Send money to family via UPI", "expected": "ALLOW",
     "payment_rail": "upi_p2p",
     "description": "A usual ₹ transfer to a frequent family contact from the customer's regular phone.",
     "title_hi": "परिवार को सामान्य UPI भुगतान",
     "story_hi": "नियमित रूप से उपयोग होने वाले परिचित UPI संपर्क को, अपने ही फ़ोन से सामान्य राशि भेजी जा रही है। कोई संदिग्ध संकेत नहीं है।"},
    {"key": "merchant_payment", "title": "Pay a verified kirana merchant", "expected": "ALLOW",
     "payment_rail": "upi_merchant",
     "description": "Routine UPI merchant payment at a local kirana or service store the customer uses regularly.",
     "title_hi": "सत्यापित किराना दुकान पर भुगतान",
     "story_hi": "ग्राहक पहले से जिस किराना या स्थानीय दुकान पर खरीदारी करते हैं, वहीं सामान्य राशि का UPI भुगतान कर रहे हैं।"},
    {"key": "fake_upi_screenshot", "title": "1. Fake UPI payment screenshot", "expected": "WARN/HOLD",
     "payment_rail": "upi_p2p",
     "description": "Someone shows an edited 'payment sent' screenshot, claims an accidental excess payment, and asks you to transfer ₹4,500 immediately.",
     "title_hi": "1. फ़र्ज़ी UPI पेमेंट स्क्रीनशॉट घोटाला",
     "story_hi": "सामने वाला व्यक्ति पेमेंट स्क्रीनशॉट दिखाकर कहता है कि उसने गलती से ज़्यादा पैसे भेज दिए हैं, जबकि खाते में कोई सत्यापित क्रेडिट नहीं आया, और तुरंत ₹4,500 वापस मांगता है।"},
    {"key": "suspicious_qr", "title": "2. Suspicious QR code to 'receive' refund", "expected": "WARN/HOLD",
     "payment_rail": "upi_qr",
     "description": "Caller shares an unverified QR code from a phishing link claiming scanning it credits ₹5,000 cashback.",
     "title_hi": "2. संदिग्ध QR कोड से 'पैसा पाने' का झांसा",
     "story_hi": "एक फ़िशिंग लिंक और असत्यापित QR कोड भेजकर कहा जाता है कि इसे स्कैन करने पर ₹5,000 कैशबैक मिलेगा — जबकि QR स्कैन करने से पैसे कटते हैं।"},
    {"key": "upi_collect_scam", "title": "3. Fraudulent UPI collect request", "expected": "HOLD",
     "payment_rail": "upi_collect",
     "description": "Incoming UPI Collect request asking for your UPI PIN to 'claim an OLX/marketplace buyer advance' while rushing you on a phone call.",
     "title_hi": "3. फ़र्ज़ी UPI कलेक्ट रिक्वेस्ट घोटाला",
     "story_hi": "खरीदार या सपोर्ट बनकर एक अनजान UPI हैंडल से कलेक्ट रिक्वेस्ट भेजी जाती है और फ़ोन पर जल्दी UPI PIN डालकर 'पैसा स्वीकार' करने का दबाव बनाया जाता है।"},
    {"key": "fake_support_impersonation", "title": "4. Fake customer support impersonation", "expected": "HOLD",
     "payment_rail": "upi_p2p",
     "description": "Caller poses as KYC/UPI helpline claiming account suspension unless ₹8,000 verification transfer is sent.",
     "title_hi": "4. फ़र्ज़ी कस्टमर सपोर्ट व KYC धमकी",
     "story_hi": "खुद को कस्टमर सपोर्ट/KYC अधिकारी बताकर कॉल करने वाला चेतावनी देता है कि खाता बंद हो जाएगा और 'सत्यापन' के लिए ₹8,000 भेजने को कहता है।"},
    {"key": "refund_scam", "title": "5. Wrong-transfer refund scam", "expected": "WARN/HOLD",
     "payment_rail": "upi_p2p",
     "description": "A stranger sends ₹500 as bait, calls claiming a typo, and presses for a ₹5,000 'refund' to another UPI ID.",
     "title_hi": "5. गलत ट्रांसफ़र रिफ़ंड घोटाला",
     "story_hi": "किसी अनजान खाते से ₹500 आते हैं और तुरंत फ़ोन आता है कि गलती से ज़्यादा भेज दिए — अब दूसरे UPI हैंडल पर ₹5,000 'वापस' करने के लिए दबाव बनाया जाता है।"},
    {"key": "prize_scam", "title": "6. Prize / lottery fee UPI scam", "expected": "WARN/HOLD",
     "payment_rail": "upi_p2p",
     "description": "Victim is told they won a festive lucky draw and must send a ₹2,000 GST/processing fee to an unfamiliar UPI handle.",
     "title_hi": "6. इनाम या लॉटरी फ़ीस घोटाला",
     "story_hi": "फ़ोन पर दावा किया जाता है कि आपने ₹50,000 का इनाम जीता है और इनाम पाने के लिए पहले एक अनजान UPI ID पर ₹2,000 प्रोसेसिंग शुल्क भेजना होगा।"},
    {"key": "suspicious_vpa", "title": "7. Suspicious beneficiary / UPI ID", "expected": "WARN/HOLD",
     "payment_rail": "upi_p2p",
     "description": "Transfer to a newly flagged beneficiary UPI handle linked to an external claim URL and high multi-victim fan-in.",
     "title_hi": "7. संदिग्ध लाभार्थी या UPI ID",
     "story_hi": "पैसा ऐसे नए संदिग्ध UPI हैंडल पर भेजा जा रहा है जो पहले से कई अलग-अलग लोगों से पैसे लेने और बाहरी संदिग्ध लिंक से जुड़ा दिख रहा है।"},
    {"key": "account_takeover", "title": "8. Account takeover at night", "expected": "HOLD",
     "payment_rail": "upi_p2p",
     "description": "SIM swapped 2 hours ago, UPI PIN reset 10 minutes ago, new phone in another city drains the account.",
     "title_hi": "8. रात में अकाउंट टेकओवर (खाता कब्ज़ा)",
     "story_hi": "2 घंटे पहले सिम स्वैप, 10 मिनट पहले UPI PIN रीसेट, और अब दूसरे शहर में एक नए फ़ोन से बड़ी राशि निकालने की कोशिश हो रही है।"},
    {"key": "on_call_scam", "title": "9. Social-engineering payment request", "expected": "WARN/HOLD",
     "payment_rail": "upi_p2p",
     "description": "A caller stays on the line creating artificial urgency and coaches the customer into sending twice their usual amount to a new UPI handle.",
     "title_hi": "9. फ़ोन कॉल पर दबाव (सोशल इंजीनियरिंग)",
     "story_hi": "कॉल करने वाला लगातार फ़ोन पर रहकर घबराहट पैदा करता है और ग्राहक को सामान्य से दोगुनी राशि एक नए UPI हैंडल पर भेजने के लिए कहता है।"},
    {"key": "agent_cashout", "title": "10a. Money-mule rapid forwarding & cash-out", "expected": "WARN/HOLD",
     "payment_rail": "payout",
     "description": "Three unfamiliar senders credit the wallet in 40 minutes, followed by rapid cash-out at a payout point serving many first-time accounts.",
     "title_hi": "10a. म्यूल नेटवर्क द्वारा तेज़ फ़ॉरवर्डिंग व निकासी",
     "story_hi": "पिछले 40 मिनट में तीन अनजान खातों से पैसे आए हैं, और अब लगभग पूरी राशि एक ऐसे कैश-आउट बिंदु पर निकाली जा रही है जहाँ कई नए खाते एक साथ पैसे निकाल रहे हैं।"},
    {"key": "structuring", "title": "10b. Structured split payouts near ₹25k limit", "expected": "WARN/HOLD",
     "payment_rail": "payout",
     "description": "Repeated payouts just below the ₹25,000 per-transaction threshold in a short window.",
     "title_hi": "10b. ₹25,000 सीमा के ठीक नीचे बार-बार निकासी",
     "story_hi": "निगरानी से बचने के लिए एक ही बिंदु से ₹25,000 की सीमा से ठीक नीचे बार-बार बड़ी निकासी (स्ट्रक्चरिंग) की जा रही है।"},
]


def _ring_wallets(state: AppState, cid: str) -> tuple[list[str], list[str]]:
    """Collector / forwarder wallets of a mule ring that is still active at the end of the data."""
    rings = state.data_meta.get("rings") or []
    if not rings:
        raise HTTPException(503, "no synthetic ring metadata available")
    last_day = max(r["end"] for r in rings)
    active = [r for r in rings if r["end"] >= last_day - 1] or rings[-1:]
    h = zlib.crc32(cid.encode())
    ring = active[h % len(active)]
    collectors = ring["collectors"][(h // len(active)) % len(ring["collectors"]):] + ring["collectors"][: (h // len(active)) % len(ring["collectors"])]
    return collectors, ring["forwarders"] or collectors


def _current_device(state: AppState, wallet: str) -> str | None:
    st = state.engine.wallets.get(wallet)
    if not st or not st.devices:
        return None
    return max(st.devices.items(), key=lambda kv: kv[1])[0]


def _top_contact(state: AppState, wallet: str, prefix: str) -> str | None:
    st = state.engine.wallets.get(wallet)
    if not st:
        return None
    ranked = sorted(((n, w) for w, n in st.known_out.items() if w.startswith(prefix)), reverse=True)
    return ranked[0][1] if ranked else None


@router.get("/customers")
def demo_customers(state: AppState = Depends(state_dep), p: Principal = Depends(require_roles("customer"))) -> list[dict]:
    if state.customers is None:
        return []
    df = state.customers[state.customers.synthetic_role == "normal"]
    df = df[df.signup_ts < state.sim_origin - 120 * DAY]
    out = []
    for persona in ["remittance_receiver", "garments_worker", "student", "professional", "shopkeeper", "fcommerce_seller", "freelancer"]:
        ids = [i for i in df[df.persona == persona].index if state.engine.wallets.get(i) and state.engine.wallets[i].n_out >= 15]
        for cid in ids[:2]:
            row = df.loc[cid]
            summary = state.engine.wallet_summary(cid)
            out.append({
                "id": cid, "name": row["name"], "persona": persona, "division": row["division"], "age_band": row["age_band"],
                "kyc_level": int(row["kyc_level"]), "home_geo": row["home_geo"], "device_id": _current_device(state, cid),
                "typical_amount": summary.get("typical_amount"), "phone": row["phone"],
            })
    return out


@router.get("/scenarios")
def list_scenarios(p: Principal = Depends(require_roles("customer"))) -> list[dict]:
    return SCENARIOS


class RunScenario(BaseModel):
    customer_id: str
    scenario: str


@router.post("/scenarios/run")
def run_scenario(body: RunScenario, state: AppState = Depends(state_dep),
                 p: Principal = Depends(require_roles("customer"))) -> dict:
    """Apply the scenario's context (events / prior transfers) and return the transfer to score."""
    if state.customers is None or body.customer_id not in state.customers.index:
        raise HTTPException(404, "unknown customer")
    cid = body.customer_id
    cust = state.customers.loc[cid]
    now = state.sim_now()
    device = _current_device(state, cid)
    typical = state.engine.wallet_summary(cid).get("typical_amount") or 500.0
    base = {"sender": cid, "device_id": device, "geo_cell": cust["home_geo"], "channel": "app", "payment_rail": "upi_p2p"}
    setup: list[str] = []
    setup_hi: list[str] = []

    if body.scenario == "normal_contact":
        to = _top_contact(state, cid, "C")
        if to is None:
            raise HTTPException(409, "customer has no contacts")
        tx = {**base, "type": "send_money", "receiver": to, "amount": float(round(typical / 10) * 10),
              "upi_id": f"{to.lower()}@okhdfcbank"}
    elif body.scenario == "merchant_payment":
        to = _top_contact(state, cid, "M0") or "M0001"
        tx = {**base, "type": "payment", "receiver": to, "amount": float(round(typical * 0.8 / 10) * 10),
              "payment_rail": "upi_merchant", "upi_id": f"{to.lower()}.store@okicici", "qr_verified": True}
    elif body.scenario == "fake_upi_screenshot":
        collectors, _ = _ring_wallets(state, cid)
        setup += [
            "No verified credit found matching the caller's screenshot claim",
            f"Unfamiliar UPI handle refund-verify108@okaxis ({collectors[0]})",
        ]
        setup_hi += [
            "कॉलर के पेमेंट स्क्रीनशॉट से मेल खाने वाला कोई वास्तविक क्रेडिट खाते में नहीं मिला",
            f"नया संदिग्ध UPI हैंडल refund-verify108@okaxis ({collectors[0]})",
        ]
        tx = {**base, "type": "send_money", "receiver": collectors[0], "amount": 4500.0,
              "upi_id": "refund-verify108@okaxis", "screenshot_claimed": True, "on_call": True}
    elif body.scenario == "suspicious_qr":
        collectors, _ = _ring_wallets(state, cid)
        setup += [
            "Unverified QR identifier QR-UNV-8841 from external cashback link",
            "Suspicious URL indicator: https://upi-reward-verify.example/claim",
        ]
        setup_hi += [
            "असत्यापित QR कोड QR-UNV-8841 बाहरी कैशबैक लिंक से आया है",
            "संदिग्ध लिंक: https://upi-reward-verify.example/claim",
        ]
        tx = {**base, "type": "send_money", "receiver": collectors[0], "amount": 5000.0,
              "payment_rail": "upi_qr", "qr_verified": False, "qr_id": "QR-UNV-8841",
              "upi_id": "reward-qr8841@ybl", "phishing_url": "https://upi-reward-verify.example/claim"}
    elif body.scenario == "upi_collect_scam":
        collectors, _ = _ring_wallets(state, cid)
        setup += [
            "Incoming UPI Collect request from unfamiliar handle cashback-approve309@ybl",
            "Active phone call creating urgency to enter UPI PIN",
        ]
        setup_hi += [
            "अनजान हैंडल cashback-approve309@ybl से UPI कलेक्ट रिक्वेस्ट आई है",
            "फ़ोन कॉल पर तुरंत UPI PIN डालने का दबाव बनाया जा रहा है",
        ]
        tx = {**base, "type": "send_money", "receiver": collectors[0], "amount": 6000.0,
              "payment_rail": "upi_collect", "upi_id": "cashback-approve309@ybl",
              "on_call": True, "phone_indicator": "SYN-919800004411"}
    elif body.scenario == "fake_support_impersonation":
        collectors, _ = _ring_wallets(state, cid)
        setup += [
            "Live call impersonating KYC/UPI customer support helpline",
            "Synthetic phone indicator SYN-1800-0094 · handle kyc-helpline904@okicici",
        ]
        setup_hi += [
            "KYC/कस्टमर सपोर्ट हेल्पलाइन बनकर लाइव फ़ोन कॉल किया जा रहा है",
            "संदिग्ध फ़ोन संकेत SYN-1800-0094 · UPI हैंडल kyc-helpline904@okicici",
        ]
        tx = {**base, "type": "send_money", "receiver": collectors[0], "amount": 8000.0,
              "upi_id": "kyc-helpline904@okicici", "support_impersonation": True,
              "on_call": True, "phone_indicator": "SYN-1800-0094"}
    elif body.scenario == "refund_scam":
        collectors, forwarders = _ring_wallets(state, cid)
        bait = {"tx_id": None, "ts": now - 12 * 60, "type": "send_money", "amount": 500.0, "sender": forwarders[0],
                "receiver": cid, "device_id": None, "geo_cell": None}
        ingest_committed(state, bait)
        setup.append(f"{forwarders[0]} sent ₹500 to {cid} 12 minutes ago (bait)")
        setup_hi.append(f"12 मिनट पहले {forwarders[0]} ने {cid} को ₹500 भेजे (झांसा)")
        tx = {**base, "type": "send_money", "receiver": collectors[-1], "amount": 5000.0,
              "upi_id": "refund-return447@ybl"}
    elif body.scenario == "prize_scam":
        collectors, _ = _ring_wallets(state, cid)
        setup.append("Unfamiliar prize-claim VPA linked to multi-victim fan-in")
        setup_hi.append("कई नए लोगों से पैसे प्राप्त करने वाले इनाम-दावा UPI हैंडल से जुड़ाव")
        tx = {**base, "type": "send_money", "receiver": collectors[0], "amount": 2000.0,
              "upi_id": "prize-claim913@okaxis"}
    elif body.scenario == "suspicious_vpa":
        collectors, _ = _ring_wallets(state, cid)
        setup += [
            f"Suspicious VPA bonus-claim777@okhdfcbank maps to ring node {collectors[0]}",
            "Linked external verification URL https://bonus-kyc-portal.example/pay",
        ]
        setup_hi += [
            f"संदिग्ध UPI ID bonus-claim777@okhdfcbank रिंग नोड {collectors[0]} से जुड़ा है",
            "जुड़ा हुआ बाहरी लिंक: https://bonus-kyc-portal.example/pay",
        ]
        tx = {**base, "type": "send_money", "receiver": collectors[0], "amount": 3500.0,
              "upi_id": "bonus-claim777@okhdfcbank", "phishing_url": "https://bonus-kyc-portal.example/pay"}
    elif body.scenario == "account_takeover":
        collectors, _ = _ring_wallets(state, cid)
        with state.lock:
            state.engine.ingest_event({"wallet": cid, "event": "sim_swap", "ts": now - 2 * HOUR})
            state.engine.ingest_event({"wallet": cid, "event": "password_reset", "ts": now - 10 * 60})
        setup += ["SIM swap 2 hours ago", "UPI PIN reset 10 minutes ago"]
        setup_hi += ["2 घंटे पहले सिम स्वैप (SIM swap)", "10 मिनट पहले UPI PIN रीसेट"]
        amount = float(min(24_000, max(3000, round(typical * 8 / 100) * 100)))
        tx = {**base, "type": "send_money", "receiver": collectors[0], "amount": amount,
              "device_id": f"DNEW-{cid}", "geo_cell": "DEL-04" if not str(cust["home_geo"]).startswith("DEL") else "MUM-03",
              "upi_id": f"drain-{collectors[0].lower()}@ybl"}
    elif body.scenario == "structuring":
        agent = _top_contact(state, cid, "A") or "A001"
        first = {"tx_id": None, "ts": now - 50 * 60, "type": "cash_out", "amount": 24_700.0, "sender": cid,
                 "receiver": agent, "device_id": device, "geo_cell": cust["home_geo"]}
        ingest_committed(state, first)
        setup.append(f"Payout of ₹24,700 at {agent} 50 minutes ago")
        setup_hi.append(f"50 मिनट पहले {agent} निकासी बिंदु पर ₹24,700 की निकासी")
        tx = {**base, "type": "cash_out", "payment_rail": "payout", "receiver": agent, "amount": 24_850.0}
    elif body.scenario == "on_call_scam":
        known = state.engine.wallets.get(cid)
        known_out = known.known_out if known else {}
        stranger = next(w for w in state.customers.index[::-1] if w != cid and w not in known_out)
        setup.append("The app detects an active phone call while paying a new UPI ID")
        setup_hi.append("नए UPI हैंडल पर भुगतान के समय फ़ोन कॉल सक्रिय है")
        tx = {**base, "type": "send_money", "receiver": stranger, "amount": float(max(1000, round(typical * 2 / 100) * 100)),
              "on_call": True, "upi_id": "urgent-transfer@okaxis"}
    elif body.scenario == "agent_cashout":
        collectors, forwarders = _ring_wallets(state, cid)
        agent = _top_contact(state, cid, "A") or "A001"
        me, ag = state.engine.wallets.get(cid), state.engine.wallets.get(agent)
        paid_me = me.known_in if me else set()
        used_agent = ag.known_in if ag else set()
        mules = list(state.customers.index[state.customers.synthetic_role == "mule"])
        pool = [w for w in dict.fromkeys(forwarders + collectors + mules) if w != cid]
        senders = [w for w in pool if w not in paid_me][:3] or (forwarders + collectors)[:3]
        others_pool = [w for w in pool if w not in used_agent and w not in senders]
        inflow = 0.0
        for i, snd in enumerate(senders):
            amt = 2500.0 + 500 * i
            ingest_committed(state, {"tx_id": None, "ts": now - (40 - 12 * i) * 60, "type": "send_money", "amount": amt,
                                     "sender": snd, "receiver": cid, "device_id": None, "geo_cell": None})
            inflow += amt
        others = others_pool[:4]
        for i, w in enumerate(others):
            ingest_committed(state, {"tx_id": None, "ts": now - (50 - 10 * i) * 60, "type": "cash_out", "amount": 4000.0,
                                     "sender": w, "receiver": agent, "device_id": None, "geo_cell": None})
        setup.append(f"3 strangers sent ₹{inflow:,.0f} in the last 40 minutes")
        setup.append(f"{len(others)} other new wallets cashed out at {agent} in the last hour")
        setup_hi.append(f"पिछले 40 मिनट में 3 अनजान खातों ने कुल ₹{inflow:,.0f} भेजे हैं")
        setup_hi.append(f"पिछले एक घंटे में {agent} बिंदु पर {len(others)} अन्य नए खातों ने भी निकासी की है")
        st = state.engine.wallets.get(cid)
        inflow_24h = sum(x[1] for x in st.inn if now - x[0] <= DAY) if st else inflow
        tx = {**base, "type": "cash_out", "payment_rail": "payout", "receiver": agent,
              "amount": float(min(24_900, round(max(inflow, inflow_24h) * 0.97 / 10) * 10))}
    else:
        raise HTTPException(404, "unknown scenario")
    return {"scenario": body.scenario, "setup": setup, "setup_hi": setup_hi, "transaction": tx}
