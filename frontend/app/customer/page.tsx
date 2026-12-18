"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

import { Button, Card, DecisionBadge, ErrorBox, Pill, RiskLevel, ScoreBar, Spinner, useApi } from "@/components/ui";
import { api, fmtINR } from "@/lib/api";
import type { DemoCustomer, Scenario, ScenarioRun, ScoreResponse, TxPayload } from "@/lib/types";

type Lang = "hi" | "en";

const PERSONA_LABEL: Record<string, string> = {
  remittance_receiver: "Family remittance user",
  garments_worker: "Factory / Gig worker",
  student: "Student",
  professional: "Salaried professional",
  shopkeeper: "Kirana merchant",
  fcommerce_seller: "Social-commerce seller",
  freelancer: "Freelancer",
};

const TX_TYPES = ["send_money", "payment", "cash_out"];
const PAYMENT_RAILS = [
  { value: "upi_p2p", en: "UPI P2P", hi: "UPI ट्रांसफ़र" },
  { value: "upi_qr", en: "UPI QR", hi: "UPI QR स्कैन" },
  { value: "upi_collect", en: "UPI Collect", hi: "UPI कलेक्ट" },
  { value: "upi_merchant", en: "UPI Merchant", hi: "UPI मर्चेंट" },
  { value: "payout", en: "Payout", hi: "कैश-आउट" },
];
const COOL_OFF_SECONDS = 20;

/** Speak warning aloud using SpeechSynthesis (Hindi hi-IN / English en-IN) with text fallback status. */
function speakWarning(text: string, lang: Lang): boolean {
  try {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!synth) return false;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const targetPrefix = lang === "hi" ? "hi" : "en";
    u.lang = lang === "hi" ? "hi-IN" : "en-IN";
    const voices = synth.getVoices();
    const voice =
      voices.find((v) => v.lang.toLowerCase() === u.lang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
    if (voice) u.voice = voice;
    u.rate = 0.92;
    synth.speak(u);
    return true;
  } catch {
    return false;
  }
}

const EXPECTED_HI: Record<string, string> = {
  ALLOW: "सुरक्षित (ALLOW)",
  "WARN/HOLD": "सावधान / रोक (WARN/HOLD)",
  HOLD: "रोक (HOLD)",
};

const TX_TYPE_HI: Record<string, string> = {
  send_money: "पैसे भेजें",
  payment: "मर्चेंट भुगतान",
  cash_out: "निकासी",
};

const FIELD_HELP: { key: keyof TxPayload; label: string; help: string }[] = [
  { key: "type", label: "लेन-देन का प्रकार", help: "हर श्रेणी के लिए अलग जोखिम नियम लागू होते हैं" },
  { key: "payment_rail", label: "UPI माध्यम (Rail)", help: "P2P, QR कोड, कलेक्ट रिक्वेस्ट या मर्चेंट" },
  { key: "sender", label: "भेजने वाला खाता", help: "लॉग-इन उपयोगकर्ता की सिंथेटिक ID" },
  { key: "receiver", label: "प्राप्तकर्ता खाता", help: "प्राप्तकर्ता नया है या संदिग्ध नेटवर्क से जुड़ा है" },
  { key: "upi_id", label: "UPI ID / हैंडल", help: "सिंथेटिक VPA पैटर्न और साझा संकेतों की जांच" },
  { key: "amount", label: "राशि (₹ INR)", help: "आपकी सामान्य भुगतान सीमा से तुलना की जाती है" },
  { key: "device_id", label: "फ़ोन / डिवाइस", help: "परिचित डिवाइस या नया जोड़ा गया फ़ोन" },
  { key: "geo_cell", label: "शहर / क्षेत्र", help: "सामान्य स्थान या अचानक नया शहर" },
  { key: "on_call", label: "फ़ोन कॉल सक्रिय", help: "कॉल के दौरान भुगतान कराना सोशल इंजीनियरिंग का बड़ा संकेत है" },
];

const SAFETY_EXAMPLES = [
  {
    title: "1. फ़र्ज़ी UPI पेमेंट स्क्रीनशॉट",
    category: "Fake UPI Payment Screenshot",
    sender: "अनजान कॉलर · +91 98XXX-XXX11",
    message: "मैंने आपको गलती से ₹5,000 भेज दिए हैं, यह स्क्रीनशॉट देखें — तुरंत ₹4,500 वापस कर दें!",
    warning: "क्रेडिट बिना जांचे स्क्रीनशॉट के भरोसे पैसे भेजने का दबाव",
    advice: "अपने बैंक या UPI ऐप के वास्तविक बैलेंस और हिस्ट्री में पैसे आए बिना कभी 'रिफ़ंड' न भेजें।",
    demoVpa: "refund-verify108@okaxis",
    demoAmount: "₹4,500",
  },
  {
    title: "2. संदिग्ध QR कोड और कलेक्ट रिक्वेस्ट",
    category: "Suspicious QR / UPI Collect Request",
    sender: "OLX / लॉटरी कॉलर",
    message: "पैसे या कैशबैक पाने के लिए यह QR स्कैन करें या UPI Collect रिक्वेस्ट स्वीकार करके PIN डालें।",
    warning: "QR स्कैन करने या Collect पर PIN डालने से पैसे कटते हैं, मिलते नहीं",
    advice: "याद रखें: पैसे प्राप्त करने के लिए कभी भी QR स्कैन करने या UPI PIN डालने की ज़रूरत नहीं होती।",
    demoVpa: "cashback-approve309@ybl",
    demoAmount: "₹6,000",
  },
  {
    title: "3. फ़र्ज़ी कस्टमर सपोर्ट / KYC धमकी",
    category: "Fake Support & KYC Impersonation",
    sender: "फ़र्ज़ी हेल्पलाइन कॉलर",
    message: "आपका UPI/KYC आज रात बंद हो जाएगा। तुरंत सत्यापन शुल्क भेजें या स्क्रीन-शेयर ऐप डाउनलोड करें।",
    warning: "खाता बंद होने का डर और OTP/UPI PIN या सत्यापन भुगतान मांगना",
    advice: "कोई भी वैध बैंक या पेमेंट ऐप कॉल पर पैसे भेजने, स्क्रीन-शेयर करने या OTP/UPI PIN बताने को नहीं कहता।",
    demoVpa: "kyc-helpline904@okicici",
    demoAmount: "₹8,000",
  },
  {
    title: "4. गलत ट्रांसफ़र रिफ़ंड और इनाम घोटाला",
    category: "Wrong-Transfer Refund & Prize Scams",
    sender: "अनजान कॉलर",
    message: "आपने ₹50,000 का इनाम जीता है, पाने के लिए पहले ₹2,000 प्रोसेसिंग फ़ीस भेजें।",
    warning: "इनाम के नाम पर एडवांस फ़ीस और फ़ोन पर जल्दबाज़ी का दबाव",
    advice: "रुकें, कॉल काट दें और परिवार के किसी भरोसेमंद व्यक्ति या आधिकारिक ऐप सपोर्ट से पुष्टि करें।",
    demoVpa: "prize-claim913@okaxis",
    demoAmount: "₹2,000",
  },
];

export default function CustomerPage() {
  const customers = useApi(() => api<DemoCustomer[]>("/simulator/customers", { role: "customer" }));
  const [picked, setPicked] = useState("");
  const [txEdit, setTx] = useState<TxPayload | null>(null);
  const [amountEdit, setAmountInput] = useState<string | null>(null);
  const [result, setResult] = useState<ScoreResponse | null>(null);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<Lang>("hi");
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const scenarios = useApi(() => api<Scenario[]>("/simulator/scenarios", { role: "customer" }));
  const [active, setActive] = useState<{ scenario: Scenario; run: ScenarioRun } | null>(null);
  const [tab, setTab] = useState<"demo" | "ai" | "learn">("demo");
  const [coolOff, setCoolOff] = useState(0);
  const [appeal, setAppeal] = useState<string | null>(null);

  useEffect(() => {
    if (coolOff <= 0) return;
    const t = window.setTimeout(() => setCoolOff((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [coolOff]);

  const TABS = [
    { key: "demo", label: "① UPI परिस्थितियाँ", hint: "10 Scam + 2 Safe Scenarios" },
    { key: "ai", label: "② AI ने क्या देखा", hint: "Signals & Pre-Payment Trace" },
    { key: "learn", label: "③ सुरक्षा गाइड", hint: "Learn UPI Fraud Patterns" },
  ] as const;

  const cid = picked || customers.data?.[0]?.id || "";
  const customer = customers.data?.find((c) => c.id === cid) ?? null;
  const tx: TxPayload | null = txEdit ?? (customer
    ? {
        type: "send_money",
        payment_rail: "upi_p2p",
        amount: Math.round((customer.typical_amount ?? 500) / 10) * 10,
        sender: customer.id,
        receiver: "",
        device_id: customer.device_id,
        geo_cell: customer.home_geo,
        channel: "app",
      }
    : null);
  const amountInput = amountEdit ?? (tx ? String(tx.amount) : "");

  function chooseCustomer(id: string) {
    setPicked(id);
    setTx(null);
    setAmountInput(null);
    setResult(null);
    setOutcome(null);
    setActive(null);
    setVoiceNote(null);
  }

  async function runScenario(sc: Scenario) {
    if (!customer) return;
    setBusy(true);
    setError(null);
    setResult(null);
    setOutcome(null);
    setVoiceNote(null);
    try {
      const run = await api<ScenarioRun>("/simulator/scenarios/run", {
        role: "customer",
        body: { customer_id: customer.id, scenario: sc.key },
      });
      setTx(run.transaction);
      setAmountInput(String(run.transaction.amount));
      setActive({ scenario: sc, run });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function send(ev?: FormEvent) {
    ev?.preventDefault();
    const amount = Number(amountInput);
    if (!tx || !tx.receiver || !Number.isFinite(amount) || amount <= 0) return;
    setBusy(true);
    setError(null);
    setOutcome(null);
    setAppeal(null);
    setVoiceNote(null);
    try {
      const r = await api<ScoreResponse>("/score", { role: "customer", body: { ...tx, amount } });
      setResult(r);
      setCoolOff(r.decision === "WARN" ? COOL_OFF_SECONDS : 0);
      if (r.decision === "ALLOW") await confirm(r, "sent");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function sendAppeal(r: ScoreResponse) {
    try {
      const res = await api<{ status: string; sla_minutes?: number }>(`/transactions/${r.transaction_id}/appeal`, {
        role: "customer",
        body: { note: "Customer states this UPI transfer is genuine" },
      });
      setAppeal(res.status === "appealed" ? `appealed:${res.sla_minutes ?? 15}` : res.status);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function confirm(r: ScoreResponse, action: "sent" | "cancelled") {
    const res = await api<{ status: string }>(`/transactions/${r.transaction_id}/confirm`, {
      role: "customer",
      body: { action },
    });
    setOutcome(res.status);
  }

  function handleVoice(text: string) {
    const ok = speakWarning(text, lang);
    setVoiceNote(
      ok
        ? lang === "hi"
          ? "वॉइस चेतावनी चलाई जा रही है (टेक्स्ट ऊपर भी उपलब्ध है)।"
          : "Playing audio caution notice (full text shown above)."
        : lang === "hi"
          ? "इस ब्राउज़र में वॉइस सिंथेसिस उपलब्ध नहीं है — ऊपर दी गई टेक्स्ट चेतावनी पढ़ें।"
          : "Browser speech synthesis is unavailable here — please read the written warning above.",
    );
  }

  if (customers.loading) return <Spinner label="Loading synthetic UPI profiles" />;
  if (customers.error) return <ErrorBox error={customers.error} onRetry={customers.reload} />;

  const msg = result?.customer_message[lang] ?? result?.customer_message.en;
  const payload: TxPayload | null = tx ? { ...tx, amount: Number(amountInput) || 0 } : null;
  const edited = !!(
    active &&
    payload &&
    (payload.receiver !== active.run.transaction.receiver ||
      payload.amount !== active.run.transaction.amount ||
      payload.type !== active.run.transaction.type)
  );

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(380px,0.9fr)_minmax(440px,1.1fr)]">
      {/* ---------- left: Pre-Payment UPI Phone Assistant ---------- */}
      <section className="space-y-3 xl:sticky xl:top-28">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">Paytm Rakshak · Pre-Payment Safety Assistant</p>
          <h1 lang={lang} className="mt-1 text-xl font-semibold text-ink">
            {lang === "hi" ? "आपका UPI सुरक्षा सहायक" : "UPI Pre-Payment Safety Check"}
          </h1>
          <p lang={lang} className="mt-1 text-sm text-ink-2">
            {lang === "hi"
              ? "पैसे भेजने से पहले प्राप्तकर्ता UPI ID, राशि और जोखिम संकेतों की जांच करें।"
              : "Inspect recipient UPI signals, risk level, and safe actions before confirming payment."}
          </p>
        </div>

        <div className="mx-auto w-full max-w-[480px]">
          <div className="rounded-[2rem] border-8 border-ink/85 bg-surface shadow-float">
            <div className="rounded-t-[1.4rem] bg-gradient-to-br from-brand to-brand-2 px-5 pb-5 pt-4 text-white">
              <div className="flex items-center justify-between text-xs opacity-95">
                <span className="font-semibold tracking-tight">
                  {lang === "hi" ? "Paytm Rakshak · UPI सुरक्षा डेमो" : "Paytm Rakshak · UPI Demo"}
                </span>
                <button
                  type="button"
                  onClick={() => setLang(lang === "hi" ? "en" : "hi")}
                  className="rounded-full border border-white/60 bg-white/10 px-2.5 py-0.5 text-xs font-medium text-white hover:bg-white/20"
                  aria-label="Switch language"
                  aria-pressed={lang === "en"}
                >
                  {lang === "hi" ? "English" : "हिंदी"}
                </button>
              </div>
              <label className="mt-3 block text-xs opacity-90" htmlFor="cust">
                {lang === "hi" ? "सिंथेटिक उपयोगकर्ता प्रोफ़ाइल" : "Signed in synthetic profile"}
              </label>
              <select
                id="cust"
                value={cid}
                onChange={(e) => chooseCustomer(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/30 bg-white/15 px-2.5 py-1.5 text-sm text-white [&>option]:text-black"
              >
                {customers.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {PERSONA_LABEL[c.persona] ?? c.persona} ({c.division})
                  </option>
                ))}
              </select>
              {customer && (
                <div className="mt-2 text-xs opacity-95">
                  {customer.id} · {customer.division} ·{" "}
                  {lang === "hi" ? "सामान्य लेन-देन" : "usual UPI"} ≈ {fmtINR(customer.typical_amount)}
                </div>
              )}
            </div>

            <form onSubmit={send} className="space-y-3 p-5">
              <h2 lang={lang} className="text-sm font-semibold text-ink">
                {lang === "hi" ? "UPI भुगतान विवरण" : "Payment details"}
              </h2>

              <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface-2 p-1">
                {TX_TYPES.map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => tx && setTx({ ...tx, type: t })}
                    className={`min-h-9 rounded-md px-2 py-1.5 text-xs ${
                      tx?.type === t ? "bg-surface font-semibold text-brand shadow-card" : "text-ink-2"
                    }`}
                  >
                    {lang === "hi" ? TX_TYPE_HI[t] : t.replace("_", " ")}
                  </button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs text-ink-2">
                  {lang === "hi" ? "प्राप्तकर्ता ID (Wallet/Node)" : "Receiver ID"}
                  <input
                    value={tx?.receiver ?? ""}
                    onChange={(e) => tx && setTx({ ...tx, receiver: e.target.value.trim() })}
                    placeholder="e.g. C00012"
                    className="mt-1 w-full px-3 py-2 text-sm"
                    required
                    pattern="[A-Za-z0-9_\-]{2,32}"
                  />
                </label>
                <label className="block text-xs text-ink-2">
                  {lang === "hi" ? "UPI हैंडल (वैकल्पिक)" : "UPI ID (optional)"}
                  <input
                    value={tx?.upi_id ?? ""}
                    onChange={(e) => tx && setTx({ ...tx, upi_id: e.target.value.trim() || undefined })}
                    placeholder="name@okaxis"
                    className="mt-1 w-full px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs text-ink-2">
                  {lang === "hi" ? "राशि (₹ INR)" : "Amount (₹ INR)"}
                  <input
                    type="number"
                    min={1}
                    max={1000000}
                    value={amountInput}
                    onChange={(e) => {
                      if (!tx) return;
                      const value = e.target.value.replace(/^0+(?=\d)/, "");
                      setAmountInput(value);
                      if (value !== "") setTx({ ...tx, amount: Number(value) });
                    }}
                    className="tabular mt-1 w-full px-3 py-2 text-sm"
                    required
                  />
                </label>
                <label className="block text-xs text-ink-2">
                  {lang === "hi" ? "UPI माध्यम (Rail)" : "Payment Rail"}
                  <select
                    value={tx?.payment_rail ?? "upi_p2p"}
                    onChange={(e) => tx && setTx({ ...tx, payment_rail: e.target.value })}
                    className="mt-1 w-full px-2.5 py-2 text-sm"
                  >
                    {PAYMENT_RAILS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {lang === "hi" ? r.hi : r.en}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex items-center gap-2 text-xs text-ink-2">
                <input
                  type="checkbox"
                  checked={!!tx?.on_call}
                  onChange={(e) => tx && setTx({ ...tx, on_call: e.target.checked })}
                />
                <span lang={lang}>
                  {lang === "hi"
                    ? "मैं अभी फ़ोन कॉल पर हूँ (सोशल-इंजीनियरिंग जांच)"
                    : "Active phone call during payment (social-engineering check)"}
                </span>
              </label>

              <div className="flex flex-wrap gap-1.5">
                {tx?.device_id && tx.device_id !== customer?.device_id && (
                  <Pill tone="brand">{lang === "hi" ? "नया फ़ोन" : "New device"}: {tx.device_id}</Pill>
                )}
                {tx?.qr_id && <Pill tone="brand">QR: {tx.qr_id}</Pill>}
                {tx?.screenshot_claimed && <Pill tone="brand">{lang === "hi" ? "स्क्रीनशॉट दावा" : "Screenshot claim"}</Pill>}
                {tx?.support_impersonation && <Pill tone="brand">{lang === "hi" ? "सपोर्ट कॉल संकेत" : "Support impersonation"}</Pill>}
              </div>

              <Button
                type="submit"
                disabled={busy || !tx?.receiver || !amountInput || Number(amountInput) <= 0}
                className="w-full"
              >
                {busy
                  ? "…"
                  : lang === "hi"
                    ? "सुरक्षा जांच के बाद भुगतान करें"
                    : "Check & Pay"}
              </Button>
              {error && <ErrorBox error={error} />}
            </form>

            {result && msg && (
              <div className="border-t border-line p-5" aria-live="polite">
                <div
                  className={`rounded-xl border p-4 ${
                    result.decision === "ALLOW"
                      ? "border-good/40 bg-good-soft"
                      : result.decision === "WARN"
                        ? "border-warning/50 bg-warning-soft"
                        : "border-critical/40 bg-critical-soft"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 lang={lang} className="text-sm font-semibold leading-snug text-ink">
                      {msg.title}
                    </h3>
                    <DecisionBadge decision={result.decision} />
                  </div>
                  {msg.reasons.length > 0 && (
                    <ul lang={lang} className="mt-2.5 space-y-1.5 text-sm text-ink">
                      {msg.reasons.map((r) => (
                        <li key={r}>• {r}</li>
                      ))}
                    </ul>
                  )}
                  <p lang={lang} className="mt-2.5 text-xs leading-relaxed text-ink-2">
                    {msg.body}
                  </p>

                  {result.decision !== "ALLOW" && (
                    <div className="mt-3 space-y-1.5">
                      <button
                        type="button"
                        onClick={() => handleVoice([msg.title, ...msg.reasons, msg.body].join(". "))}
                        className="text-xs font-semibold text-brand underline"
                      >
                        {lang === "hi" ? "🔊 हिंदी में चेतावनी सुनें" : "🔊 Listen to warning"}
                      </button>
                      {voiceNote && (
                        <p lang={lang} className="rounded-lg bg-surface/80 px-2.5 py-1.5 text-[11px] text-ink-2">
                          {voiceNote}
                        </p>
                      )}
                    </div>
                  )}

                  {!outcome && result.decision === "WARN" && (
                    <>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <Button onClick={() => confirm(result, "cancelled")}>
                          {lang === "hi" ? "भुगतान रद्द करें" : "Cancel"}
                        </Button>
                        <Button variant="secondary" disabled={coolOff > 0} onClick={() => confirm(result, "sent")}>
                          {coolOff > 0
                            ? lang === "hi"
                              ? `थोड़ा रुकें… ${coolOff}s`
                              : `Cool-off… ${coolOff}s`
                            : lang === "hi"
                              ? "फिर भी भेजें"
                              : "Send anyway"}
                        </Button>
                      </div>
                      <p lang={lang} className="mt-2 text-[11px] leading-relaxed text-ink-2">
                        {lang === "hi"
                          ? "आगे बढ़ने से पहले परिवार या किसी भरोसेमंद व्यक्ति से पुष्टि करें। ठग चाहते हैं कि आप बिना सोचे तुरंत पैसे भेज दें।"
                          : "Pause and verify with someone you trust before sending. Never share OTP or UPI PIN."}
                      </p>
                    </>
                  )}

                  {!outcome && result.decision === "HOLD" && (
                    <div className="mt-3 grid grid-cols-1 gap-2">
                      <Button onClick={() => confirm(result, "cancelled")}>
                        {lang === "hi" ? "भुगतान रद्द करें" : "Cancel this payment"}
                      </Button>
                      <p lang={lang} className="text-center text-xs text-ink-2">
                        {lang === "hi"
                          ? "या मानव विश्लेषक (Human Analyst) की सुरक्षा जांच का इंतज़ार करें"
                          : "Or wait for human analyst review — your money has not left the account"}
                      </p>
                    </div>
                  )}

                  {result.decision !== "ALLOW" && outcome !== "CANCELLED" && (
                    appeal ? (
                      <p lang={lang} className="mt-2 text-xs font-medium text-ink">
                        {appeal.startsWith("appealed")
                          ? lang === "hi"
                            ? `✓ अपील दर्ज हो गई है। विश्लेषक ${appeal.split(":")[1]} मिनट के भीतर जांच करेंगे।`
                            : `✓ Appeal received. An analyst will review it within ${appeal.split(":")[1]} minutes.`
                          : lang === "hi"
                            ? "यह लेन-देन पहले ही जांचा जा चुका है।"
                            : "This payment has already been reviewed."}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => sendAppeal(result)}
                        className="mt-2 block text-xs font-medium text-brand underline"
                      >
                        {lang === "hi" ? "यह असली लेन-देन है? समीक्षा अनुरोध भेजें" : "Genuine payment? Request review"}
                      </button>
                    )
                  )}

                  {outcome && (
                    <div className="mt-3 space-y-1">
                      <p lang={lang} className="text-sm font-semibold text-ink">
                        {outcome === "SENT"
                          ? lang === "hi"
                            ? "✓ भुगतान पूरा हुआ"
                            : "✓ Payment completed"
                          : lang === "hi"
                            ? "✓ लेन-देन रद्द कर दिया गया — आपके पैसे सुरक्षित हैं"
                            : "✓ Cancelled — your money is safe"}
                      </p>
                      {outcome === "SENT" && result.decision !== "ALLOW" && (
                        <Link href="/response" className="inline-block text-xs font-medium text-brand underline">
                          {lang === "hi"
                            ? "धोखाधड़ी की आशंका है? पोस्ट-फ्रॉड हेल्प डेस्क खोलें →"
                            : "Sent by mistake? Open Post-Fraud Response Assistant →"}
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ---------- right: 3-tab Scenario, Evidence Trace & Safety Guide ---------- */}
      <section aria-label="Demo panel" className="min-w-0 space-y-4">
        <div role="tablist" aria-label="Simulator views" className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-surface-2/80 p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              type="button"
              id={`tab-${t.key}`}
              aria-selected={tab === t.key}
              aria-controls={`panel-${t.key}`}
              onClick={() => setTab(t.key)}
              className={`min-h-11 rounded-xl border-b-2 px-2 py-2 text-center transition ${
                tab === t.key
                  ? "border-brand bg-surface text-brand shadow-card"
                  : "border-transparent text-ink-2 hover:bg-surface/70"
              }`}
            >
              <span lang="hi" className="block text-sm font-semibold">
                {t.label}
                {t.key === "ai" && result ? " ●" : ""}
              </span>
              <span className="block text-[10px] text-muted">{t.hint}</span>
            </button>
          ))}
        </div>

        {tab === "demo" && (
          <div role="tabpanel" id="panel-demo" aria-labelledby="tab-demo" className="space-y-4">
            <Card
              title={<span lang="hi">भारतीय UPI धोखाधड़ी परिस्थितियाँ चुनें</span>}
              subtitle={
                <span lang="hi">
                  किसी भी परिस्थिति पर क्लिक करें — सिस्टम पिछले संकेत सेट करके फ़ॉर्म भरेगा। फिर{" "}
                  <strong>सुरक्षा जांच के बाद भुगतान करें</strong> दबाएँ।
                </span>
              }
            >
              {scenarios.loading ? (
                <Spinner label="Loading UPI scenarios" />
              ) : scenarios.error ? (
                <ErrorBox error={scenarios.error} onRetry={scenarios.reload} />
              ) : (
                <div className="grid gap-2">
                  {scenarios.data?.map((sc) => {
                    const on = active?.scenario.key === sc.key;
                    const risky = sc.expected !== "ALLOW";
                    return (
                      <button
                        key={sc.key}
                        type="button"
                        onClick={() => runScenario(sc)}
                        disabled={busy || !customer}
                        aria-pressed={on}
                        className={`rounded-xl border p-3 text-left transition disabled:opacity-50 ${
                          on
                            ? "border-brand bg-brand-soft shadow-card"
                            : "border-line bg-surface hover:border-brand/50 hover:bg-surface-2"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span>
                            <span lang="hi" className="block text-sm font-semibold text-ink">
                              {sc.title_hi ?? sc.title}
                            </span>
                            <span className="block text-[11px] text-muted">
                              {sc.title} {sc.payment_rail ? `· ${sc.payment_rail}` : ""}
                            </span>
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              risky ? "bg-critical-soft text-critical-text" : "bg-good-soft text-good-text"
                            }`}
                          >
                            {EXPECTED_HI[sc.expected] ?? sc.expected}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </Card>

            {active && (
              <Card title={<span lang="hi">परिस्थिति विवरण: {active.scenario.title_hi ?? active.scenario.title}</span>}>
                <p lang="hi" className="text-sm leading-6 text-ink">
                  {active.scenario.story_hi ?? active.scenario.description}
                </p>
                <p className="mt-1.5 text-xs text-muted">{active.scenario.description}</p>
                {(active.run.setup_hi?.length ?? 0) > 0 && (
                  <div className="mt-3 rounded-xl border border-warning/50 bg-warning-soft p-3">
                    <p lang="hi" className="text-xs font-semibold text-warning-text">
                      सिस्टम द्वारा रिकॉर्ड किए गए पूर्व संकेत (Backend Context)
                    </p>
                    <ul lang="hi" className="mt-1 space-y-1 text-sm text-ink">
                      {active.run.setup_hi!.map((x) => (
                        <li key={x}>• {x}</li>
                      ))}
                    </ul>
                    <ul className="mt-1.5 space-y-0.5 text-xs text-ink-2">
                      {active.run.setup.map((x) => (
                        <li key={x}>· {x}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>
            )}

            {result && (
              <button
                type="button"
                onClick={() => setTab("ai")}
                className="w-full rounded-xl border border-brand/30 bg-brand-soft px-4 py-3 text-left text-sm font-semibold text-brand"
              >
                <span lang="hi">परिणाम तैयार है: AI ने कौन-से संकेत देखे, विस्तार से देखें →</span>
              </button>
            )}
          </div>
        )}

        {tab === "ai" && (
          <div role="tabpanel" id="panel-ai" aria-labelledby="tab-ai" className="space-y-4">
            {payload && (
              <Card
                title={<span lang="hi">स्कोरिंग API को भेजा गया डेटा</span>}
                subtitle={
                  <span>
                    <code className="rounded bg-surface-2 px-1.5 py-0.5 text-ink">POST /api/v1/score</code>
                  </span>
                }
                actions={edited ? <Pill>फ़ॉर्म बदला गया</Pill> : undefined}
              >
                <dl className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                  {FIELD_HELP.map((f) => {
                    const raw = payload[f.key];
                    const value =
                      raw == null || raw === ""
                        ? "—"
                        : f.key === "amount"
                          ? `${raw} (${fmtINR(Number(raw))})`
                          : String(raw);
                    const flag =
                      (f.key === "device_id" && customer && raw && raw !== customer.device_id) ||
                      (f.key === "geo_cell" && customer && raw && raw !== customer.home_geo);
                    return (
                      <div
                        key={f.key}
                        className={`grid grid-cols-[minmax(0,9.5rem)_1fr] gap-3 px-3 py-2 text-sm ${
                          flag ? "bg-critical-soft/60" : ""
                        }`}
                      >
                        <dt>
                          <span lang="hi" className="block font-medium text-ink">
                            {f.label}
                          </span>
                          <code className="text-[11px] text-muted">{f.key}</code>
                        </dt>
                        <dd className="min-w-0">
                          <span className="tabular block break-all font-mono text-ink">{value}</span>
                          <span lang="hi" className="block text-[11px] text-ink-2">
                            {flag
                              ? f.key === "device_id"
                                ? `नया डिवाइस! सामान्य डिवाइस ${customer?.device_id}`
                                : `नया स्थान! सामान्य शहर कोड ${customer?.home_geo}`
                              : f.help}
                          </span>
                        </dd>
                      </div>
                    );
                  })}
                </dl>
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-medium text-brand">View raw JSON payload</summary>
                  <pre className="mt-2 overflow-x-auto rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-ink">
                    {JSON.stringify(payload, null, 2)}
                  </pre>
                </details>
              </Card>
            )}

            <Card
              title="Behind the scenes (Multi-Detector Trace)"
              subtitle="Calibrated ML risk, graph proximity, rules, and UPI attack detectors."
            >
              {!result ? (
                <p className="text-sm text-muted">Run a scenario or submit a payment to inspect all detector signals.</p>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <DecisionBadge decision={result.decision} size="lg" />
                    <RiskLevel
                      score={result.risk_score}
                      decision={result.decision}
                      warnT={result.policy.variables.warn_t}
                      holdT={result.policy.variables.hold_t}
                    />
                    <span className="tabular text-sm text-ink-2">
                      latency <strong className="text-ink">{result.latency_ms} ms</strong>
                    </span>
                    <Pill>model {result.model_version}</Pill>
                    <Pill>policy v{result.policy_version}</Pill>
                  </div>
                  <div className="space-y-2">
                    {result.signals.map((s) => (
                      <ScoreBar
                        key={s.detector}
                        label={`${s.detector}${s.ok ? "" : " (failed)"}`}
                        value={s.score}
                        threshold={s.detector === "lgbm" ? result.policy.variables.warn_t : undefined}
                      />
                    ))}
                  </div>
                  <div>
                    <div className="text-xs font-medium text-ink-2">Verified reason codes</div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {result.reason_codes.length ? (
                        result.reason_codes.map((r) => (
                          <Pill key={r} tone="brand">
                            {r}
                          </Pill>
                        ))
                      ) : (
                        <span className="text-xs text-muted">none (allowed)</span>
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-ink-2">
                    <strong className="text-ink">Policy tier matched:</strong>{" "}
                    <code className="rounded bg-surface px-1 py-0.5 text-ink">{result.policy.matched}</code>. All warnings
                    indicate risk signals, not certainty.
                  </div>
                  <div className="flex flex-wrap gap-4 text-sm font-medium">
                    {result.alert_id && (
                      <Link href={`/analyst/cases/${result.alert_id}`} className="text-brand underline">
                        Open alert #{result.alert_id} in Analyst Console →
                      </Link>
                    )}
                    <Link href={`/graph?entity=${encodeURIComponent(payload?.receiver || "")}`} className="text-brand underline">
                      Inspect in UPI Scam Graph →
                    </Link>
                  </div>
                </div>
              )}
            </Card>
          </div>
        )}

        {tab === "learn" && (
          <div role="tabpanel" id="panel-learn" aria-labelledby="tab-learn" className="space-y-4">
            <div className="rounded-2xl border-l-4 border-warning bg-warning-soft p-4 sm:p-5">
              <p className="text-xs font-semibold uppercase text-warning-text">सुरक्षा नियम · Safety Notice</p>
              <h2 lang="hi" className="mt-1 text-lg font-semibold text-ink">
                संदेह होने पर रुकें, सत्यापित करें, कभी भी PIN या OTP न बताएं
              </h2>
              <p lang="hi" className="mt-2 text-sm leading-6 text-ink">
                किसी भी व्यक्ति को OTP, UPI PIN, MPIN, पासवर्ड या रिकवरी कोड न बताएं। पैसे प्राप्त करने के लिए कभी भी QR कोड
                स्कैन करने या Collect रिक्वेस्ट स्वीकार करने की आवश्यकता नहीं होती।
              </p>
              <p lang="hi" className="mt-2 text-xs text-ink-2">
                यदि आप पहले ही संदिग्ध भुगतान कर चुके हैं, तो{" "}
                <Link href="/response" className="font-semibold text-brand underline">
                  Post-Fraud Help Desk (1930 गाइड)
                </Link>{" "}
                का उपयोग करें।
              </p>
            </div>

            <Card title="प्रमुख UPI धोखाधड़ी उदाहरण" subtitle="हर पैटर्न को खोलकर चेतावनी संकेत व सुरक्षित कदम समझें">
              <div className="divide-y divide-line">
                {SAFETY_EXAMPLES.map((example) => (
                  <details key={example.category} className="group py-3 first:pt-0 last:pb-0">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-left">
                      <span>
                        <span lang="hi" className="block text-sm font-semibold text-ink">
                          {example.title}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted">{example.category}</span>
                      </span>
                      <span aria-hidden="true" className="text-lg text-brand transition-transform group-open:rotate-45">
                        +
                      </span>
                    </summary>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-line bg-surface-2 p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span lang="hi" className="text-xs font-semibold text-ink">
                            नमुना संदेश
                          </span>
                          <span className="text-[10px] font-medium uppercase text-muted">Synthetic example</span>
                        </div>
                        <div className="space-y-2 rounded-md bg-surface p-3">
                          <p className="text-[11px] text-muted">{example.sender}</p>
                          <p lang="hi" className="rounded-lg bg-brand-soft p-2.5 text-sm leading-6 text-ink">
                            {example.message}
                          </p>
                          <p className="font-mono text-xs text-muted">
                            {example.demoVpa} · {example.demoAmount}
                          </p>
                        </div>
                      </div>
                      <div className="border-l-2 border-warning pl-3">
                        <p className="text-xs font-semibold text-warning-text">खतरे का संकेत (Red flag)</p>
                        <p lang="hi" className="mt-1 text-sm font-medium leading-6 text-ink">
                          {example.warning}
                        </p>
                        <p className="mt-3 text-xs font-semibold text-ink-2">सुरक्षित कदम (Safe action)</p>
                        <p lang="hi" className="mt-1 text-sm leading-6 text-ink-2">
                          {example.advice}
                        </p>
                      </div>
                    </div>
                  </details>
                ))}
              </div>
            </Card>
          </div>
        )}
      </section>
    </div>
  );
}
