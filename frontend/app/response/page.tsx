"use client";

import { FormEvent, useState } from "react";

import { Button, Card, ErrorBox, PageHeader, Pill, Spinner, useApi } from "@/components/ui";
import { api } from "@/lib/api";
import type { PostFraudGuideResponse } from "@/lib/types";

interface ReferenceGuide {
  incident_types: { key: string; en: string; hi: string }[];
  never_share_credentials: string[];
  official_india_channels: { channel: string; detail: string }[];
  security_reminder: { en: string; hi: string };
  disclaimer: { en: string; hi: string };
}

export default function PostFraudResponsePage() {
  const ref = useApi(() => api<ReferenceGuide>("/response/guide", { role: "customer" }));
  const [lang, setLang] = useState<"hi" | "en">("hi");
  const [incidentType, setIncidentType] = useState("upi_collect_scam");
  const [amountInr, setAmountInr] = useState("5000");
  const [occurredAt, setOccurredAt] = useState("Today around 2:30 PM IST");
  const [counterparty, setCounterparty] = useState("refund-help@ybl");
  const [utr, setUtr] = useState("");
  const [bankApp, setBankApp] = useState("UPI App / Bank");
  const [phoneLink, setPhoneLink] = useState("");
  const [credentialsShared, setCredentialsShared] = useState(false);
  const [whatHappened, setWhatHappened] = useState("");
  const [evidenceItems, setEvidenceItems] = useState<string[]>(["UPI transaction screenshot", "Bank SMS alert"]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guide, setGuide] = useState<PostFraudGuideResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const EVIDENCE_OPTIONS = [
    "UPI transaction screenshot",
    "Bank SMS alert",
    "Caller phone number / call log",
    "Chat messages / phishing URL",
    "QR code image",
  ];

  function toggleEvidence(item: string) {
    setEvidenceItems((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const res = await api<PostFraudGuideResponse>("/response/guide", {
        role: "customer",
        body: {
          incident_type: incidentType,
          language: lang,
          amount_inr: Number(amountInr) || 100,
          occurred_at: occurredAt,
          counterparty_vpa_or_name: counterparty,
          utr_or_tx_ref: utr,
          bank_or_app_used: bankApp,
          phone_or_link_seen: phoneLink,
          credentials_shared: credentialsShared,
          what_happened: whatHappened,
          evidence_items: evidenceItems,
        },
      });
      setGuide(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copyBrief() {
    if (!guide) return;
    try {
      await navigator.clipboard.writeText(guide.incident_brief_text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (ref.loading) return <Spinner label="Loading Post-Fraud Response Assistant" />;
  if (ref.error) return <ErrorBox error={ref.error} onRetry={ref.reload} />;

  const hi = lang === "hi";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Paytm Rakshak · Guided Incident Response"
        title="Post-Fraud Response Assistant"
        description={
          hi
            ? "यदि आपको संदेह है कि आपके साथ UPI धोखाधड़ी हुई है, तो यह गाइड साक्ष्य व्यवस्थित करने और बैंक / 1930 रिपोर्टिंग के चरण समझाने में मदद करती है।"
            : "Organize what happened into a clear chronological report and review official bank, 1930 helpline, and cybercrime.gov.in reporting steps."
        }
        actions={
          <Button variant="secondary" onClick={() => setLang(hi ? "en" : "hi")}>
            {hi ? "Switch to English" : "हिंदी में देखें"}
          </Button>
        }
      />

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-critical/40 bg-critical-soft p-4 text-sm text-ink" role="alert">
          <div className="text-xs font-bold uppercase tracking-wider text-critical-text">
            {hi ? "क्रेडेंशियल सुरक्षा चेतावनी" : "Critical Security Rule"}
          </div>
          <p lang={lang} className="mt-1 leading-relaxed">
            {hi ? ref.data?.security_reminder.hi : ref.data?.security_reminder.en}
          </p>
        </div>
        <div className="rounded-2xl border border-warning/50 bg-warning-soft p-4 text-sm text-ink" role="note">
          <div className="text-xs font-bold uppercase tracking-wider text-warning-text">
            {hi ? "पैसा वापसी की गारंटी नहीं" : "No Reversal Guarantee"}
          </div>
          <p lang={lang} className="mt-1 leading-relaxed">
            {hi ? ref.data?.disclaimer.hi : ref.data?.disclaimer.en}
          </p>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1.05fr_1fr]">
        <Card
          title={hi ? "1. घटना का विवरण भरें (केवल सिंथेटिक/संदर्भ जानकारी)" : "1. Record Incident Details"}
          subtitle={
            hi
              ? "कृपया कभी भी OTP, UPI PIN, पासवर्ड या CVV यहाँ या कहीं भी दर्ज न करें।"
              : "Never enter OTP, UPI PIN, MPIN, passwords, CVV, or recovery codes."
          }
        >
          <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-ink-2">
                {hi ? "धोखाधड़ी का प्रकार" : "What kind of incident occurred?"}
                <select
                  value={incidentType}
                  onChange={(e) => setIncidentType(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm"
                >
                  {ref.data?.incident_types.map((it) => (
                    <option key={it.key} value={it.key}>
                      {hi ? it.hi : it.en}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs text-ink-2">
                {hi ? "राशि (₹ INR)" : "Amount involved (₹ INR)"}
                <input
                  type="number"
                  min={1}
                  max={10000000}
                  value={amountInr}
                  onChange={(e) => setAmountInr(e.target.value)}
                  className="tabular mt-1 w-full px-3 py-2 text-sm"
                  required
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-ink-2">
                {hi ? "लगभग समय और तारीख" : "Approximate date & time"}
                <input
                  value={occurredAt}
                  onChange={(e) => setOccurredAt(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm"
                  required
                />
              </label>
              <label className="block text-xs text-ink-2">
                {hi ? "प्रयुक्त बैंक / UPI ऐप" : "Bank or UPI app used"}
                <input
                  value={bankApp}
                  onChange={(e) => setBankApp(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-ink-2">
                {hi ? "प्राप्तकर्ता UPI ID / नाम (यदि ज्ञात हो)" : "Counterparty UPI ID / name"}
                <input
                  value={counterparty}
                  onChange={(e) => setCounterparty(e.target.value)}
                  placeholder="e.g. suspicious@ybl"
                  className="mt-1 w-full px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs text-ink-2">
                {hi ? "12-अंकीय UTR / लेन-देन संदर्भ" : "UTR / Transaction ID (no PINs)"}
                <input
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                  placeholder="e.g. 635219001234"
                  className="mt-1 w-full px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block text-xs text-ink-2">
              {hi ? "संदिग्ध फ़ोन नंबर, लिंक या QR विवरण" : "Suspicious phone number, URL, or QR details seen"}
              <input
                value={phoneLink}
                onChange={(e) => setPhoneLink(e.target.value)}
                placeholder="e.g. SYN-9198... or https://..."
                className="mt-1 w-full px-3 py-2 text-sm"
              />
            </label>

            <div>
              <span className="block text-xs text-ink-2">
                {hi ? "आपके पास कौन-से साक्ष्य उपलब्ध हैं?" : "Evidence items you currently have"}
              </span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {EVIDENCE_OPTIONS.map((ev) => {
                  const on = evidenceItems.includes(ev);
                  return (
                    <button
                      type="button"
                      key={ev}
                      onClick={() => toggleEvidence(ev)}
                      aria-pressed={on}
                      className={`rounded-full border px-3 py-1 text-xs transition ${
                        on ? "border-brand bg-brand-soft font-medium text-brand" : "border-line bg-surface-2 text-ink-2"
                      }`}
                    >
                      {on ? "✓ " : ""}
                      {ev}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block text-xs text-ink-2">
              {hi ? "क्या हुआ, संक्षेप में लिखें (कम से कम 10 अक्षर)" : "Describe what happened step by step (min 10 chars)"}
              <textarea
                rows={4}
                minLength={10}
                maxLength={1500}
                value={whatHappened}
                onChange={(e) => setWhatHappened(e.target.value)}
                placeholder={
                  hi
                    ? "उदाहरण: एक कॉलर ने खुद को कस्टमर सपोर्ट बताया और QR कोड स्कैन करके ₹5,000 भेजने को कहा..."
                    : "Example: Caller claimed to be customer support and asked me to approve a collect request for ₹5,000..."
                }
                className="mt-1 w-full p-2.5 text-sm"
                required
              />
            </label>

            <label className="flex items-center gap-2 text-xs text-ink-2">
              <input
                type="checkbox"
                checked={credentialsShared}
                onChange={(e) => setCredentialsShared(e.target.checked)}
              />
              <span lang={lang}>
                {hi
                  ? "कॉल के दौरान स्क्रीन-शेयरिंग ऐप या पासवर्ड/सिम जोखिम होने की आशंका है"
                  : "A screen-sharing app or account credential risk may have occurred"}
              </span>
            </label>

            {error && <ErrorBox error={error} />}

            <Button type="submit" disabled={busy || whatHappened.trim().length < 10} className="w-full">
              {busy
                ? "…"
                : hi
                  ? "घटना सारांश और रिपोर्टिंग गाइड तैयार करें"
                  : "Generate Chronological Summary & Action Plan"}
            </Button>
          </form>
        </Card>

        <div className="space-y-4">
          {!guide ? (
            <Card
              title={hi ? "आधिकारिक रिपोर्टिंग चैनल (भारत)" : "Official Reporting Channels (India)"}
              subtitle={hi ? "यह जानकारी बिना डेटा सेव किए तुरंत गाइड तैयार करती है।" : "Stateless helper: nothing is persisted to disk."}
            >
              <ul className="space-y-2.5 text-sm">
                {ref.data?.official_india_channels.map((ch) => (
                  <li key={ch.channel} className="rounded-xl border border-line bg-surface-2/60 p-3">
                    <div className="font-semibold text-ink">{ch.channel}</div>
                    <div className="mt-0.5 text-xs text-ink-2">{ch.detail}</div>
                  </li>
                ))}
              </ul>
              <div className="mt-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Never share these anywhere
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {ref.data?.never_share_credentials.map((item) => (
                    <Pill key={item} tone="brand">
                      No {item}
                    </Pill>
                  ))}
                </div>
              </div>
            </Card>
          ) : (
            <>
              <Card
                title={hi ? "2. घटना का समय-क्रम सारांश" : "2. Chronological Incident Summary"}
                subtitle={hi ? "यह डेटाबेस में सेव नहीं किया जाता।" : "Generated in memory; not stored in database."}
                actions={
                  <Button variant="secondary" onClick={copyBrief}>
                    {copied ? (hi ? "कॉपी हो गया ✓" : "Copied ✓") : hi ? "रिपोर्ट कॉपी करें" : "Copy Brief"}
                  </Button>
                }
              >
                <ol className="space-y-2.5">
                  {guide.chronological_summary.map((s) => (
                    <li key={s.step} className="flex gap-3 rounded-xl border border-line bg-surface-2/60 p-3 text-sm">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">
                        {s.step}
                      </span>
                      <div>
                        <div className="font-semibold text-ink">{s.stage}</div>
                        <div lang={lang} className="mt-0.5 text-xs leading-relaxed text-ink-2">
                          {s.detail}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
                <pre lang={lang} className="mt-3 whitespace-pre-wrap rounded-xl border border-line bg-surface-2 p-3 text-xs leading-relaxed text-ink">
                  {guide.incident_brief_text}
                </pre>
              </Card>

              <Card title={hi ? "3. अगले आवश्यक कदम" : "3. Recommended Next Steps"}>
                <div className="space-y-2.5">
                  {guide.next_steps.map((st, idx) => (
                    <div key={idx} className="rounded-xl border border-line p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span lang={lang} className="text-sm font-semibold text-ink">
                          {st.title}
                        </span>
                        <Pill tone="brand">{st.priority}</Pill>
                      </div>
                      <p lang={lang} className="mt-1 leading-relaxed text-ink-2">
                        {st.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>

              <Card title={hi ? "4. साक्ष्य चेकलिस्ट" : "4. Evidence Checklist"}>
                <ul className="space-y-2 text-xs">
                  {guide.organized_evidence.map((e) => (
                    <li key={e.item} className="flex items-start justify-between gap-2 border-b border-line/70 pb-2 last:border-0 last:pb-0">
                      <div>
                        <div className="font-medium text-ink">{e.item}</div>
                        <div className="text-ink-2">{e.value}</div>
                      </div>
                      <Pill tone={e.collected ? "brand" : "neutral"}>{e.collected ? "Ready" : "Needed"}</Pill>
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
