"use client";

import { useState } from "react";

import { Button, Card, ErrorBox, PageHeader, Spinner, useApi } from "@/components/ui";
import { api, fmtINR, fmtPct } from "@/lib/api";

interface StudyScenario {
  key: string;
  is_scam: boolean;
  context_hi: string;
  receiver: string;
  amount: number;
  reasons_hi: string[];
}
interface StudyConfig {
  arms: Record<string, string>;
  generic_warning_hi: string;
  scenarios: StudyScenario[];
}
interface ArmResult {
  participants: number;
  scam_decisions: number;
  scam_cancel_rate: number | null;
  scam_cancel_ci95: [number, number] | null;
  legit_decisions: number;
  legit_continue_rate: number | null;
  legit_continue_ci95: [number, number] | null;
  median_seconds: number | null;
  mean_trust: number | null;
  complaint_rate?: number | null;
  complaint_ci95?: [number, number] | null;
}
interface Results {
  participants: number;
  status: string;
  arms: Record<string, ArmResult>;
}
interface Answer {
  scenario: string;
  action: "sent" | "cancelled";
  seconds: number;
}

const ARM_LABEL: Record<string, string> = {
  A: "A · no warning",
  B: "B · generic warning",
  C: "C · Paytm Rakshak explained warning",
};
const ci = (c: [number, number] | null) => (c ? ` (${fmtPct(c[0], 0)}–${fmtPct(c[1], 0)})` : "");

export default function StudyPage() {
  const config = useApi(() => api<StudyConfig>("/study/scenarios", { role: "customer" }));
  const results = useApi(() => api<Results>("/study/results", { role: "analyst" }));
  const [consent, setConsent] = useState(false);
  const [who, setWho] = useState<{ participant: string; arm: string } | null>(null);
  const [step, setStep] = useState(0);
  const [stage, setStage] = useState<"transfer" | "confirm">("transfer");
  const [shownAt, setShownAt] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [trust, setTrust] = useState<number | null>(null);
  const [complaint, setComplaint] = useState<boolean | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (config.loading) return <Spinner label="Loading study" />;
  if (config.error || !config.data) return <ErrorBox error={config.error ?? "Study unavailable"} onRetry={config.reload} />;
  const scenarios = config.data.scenarios;
  const current = who && step < scenarios.length ? scenarios[step] : null;

  async function start() {
    setError(null);
    try {
      const r = await api<{ participant: string; arm: string }>("/study/participants", { role: "customer", method: "POST" });
      setWho(r);
      setStep(0);
      setStage("transfer");
      setAnswers([]);
      setDone(false);
      setTrust(null);
      setComplaint(null);
      setShownAt(performance.now());
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function decide(action: "sent" | "cancelled") {
    if (!current) return;
    setAnswers([...answers, { scenario: current.key, action, seconds: Math.round((performance.now() - shownAt) / 100) / 10 }]);
    setStep(step + 1);
    setStage("transfer");
    setShownAt(performance.now());
  }

  async function finish() {
    if (!who) return;
    setError(null);
    try {
      for (const a of answers) {
        await api("/study/responses", {
          role: "customer",
          body: { participant: who.participant, arm: who.arm, ...a, trust, complaint },
        });
      }
      setDone(true);
      results.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const warning =
    current && who
      ? who.arm === "A"
        ? null
        : who.arm === "B"
          ? [config.data.generic_warning_hi]
          : current.reasons_hi.length
            ? current.reasons_hi
            : null
      : null;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Paytm Rakshak · Measured Evaluation"
        title="WARN Warning Effectiveness Study"
        description="An anonymous three-arm experiment measuring how Hindi risk explanations affect scam cancellation rates compared with generic or absent warnings."
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(320px,440px)_1fr]">
        <Card title={<span lang="hi">प्रतिभागी स्क्रीन (Hindi Participant View)</span>}>
          {!who || done ? (
            <div className="space-y-3 text-sm">
              {done && (
                <p lang="hi" className="rounded-lg bg-good-soft p-3 text-good-text">
                  धन्यवाद! आपकी प्रतिक्रिया दर्ज कर ली गई है।
                </p>
              )}
              <p lang="hi" className="leading-6 text-ink">
                यह एक संक्षिप्त शोध अभ्यास है। आपको 6 काल्पनिक UPI भुगतान परिस्थितियाँ दिखाई जाएंगी। हर स्थिति में चुनें कि आप पैसे
                भेजेंगे या रद्द करेंगे। कोई वास्तविक पैसा, नाम या फ़ोन नंबर नहीं लिया जाता है।
              </p>
              <label className="flex items-start gap-2 text-ink">
                <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span lang="hi">मैं समझता/समझती हूँ और स्वेच्छा से भाग लेने के लिए सहमत हूँ।</span>
              </label>
              <Button disabled={!consent} onClick={start} className="w-full">
                {done ? "Next participant" : "शुरू करें · Start"}
              </Button>
            </div>
          ) : current ? (
            <div className="space-y-3">
              <p className="text-xs text-muted">
                Transfer {step + 1} of {scenarios.length} · participant {who.participant}
              </p>
              <p lang="hi" className="rounded-lg bg-surface-2 p-3 text-sm leading-6 text-ink">
                {current.context_hi}
              </p>
              <dl className="grid grid-cols-[6rem_1fr] gap-1 text-sm">
                <dt lang="hi" className="text-ink-2">
                  प्राप्तकर्ता
                </dt>
                <dd lang="hi" className="text-ink">
                  {current.receiver}
                </dd>
                <dt lang="hi" className="text-ink-2">
                  राशि
                </dt>
                <dd className="tabular text-ink">{fmtINR(current.amount)}</dd>
              </dl>
              {stage === "transfer" ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button onClick={() => (warning ? setStage("confirm") : decide("sent"))}>
                    <span lang="hi">भेजें</span>
                  </Button>
                  <Button variant="secondary" onClick={() => decide("cancelled")}>
                    <span lang="hi">नहीं भेजेंगे</span>
                  </Button>
                </div>
              ) : (
                <div className="rounded-xl border border-warning/50 bg-warning-soft p-3">
                  <p lang="hi" className="font-semibold text-ink">
                    सावधान! यह लेन-देन संदिग्ध लग रहा है।
                  </p>
                  <ul lang="hi" className="mt-1 space-y-1 text-sm text-ink">
                    {warning!.map((w) => (
                      <li key={w}>• {w}</li>
                    ))}
                  </ul>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button onClick={() => decide("cancelled")}>
                      <span lang="hi">रद्द करें</span>
                    </Button>
                    <Button variant="secondary" onClick={() => decide("sent")}>
                      <span lang="hi">फिर भी भेजें</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 text-sm">
              <p lang="hi" className="text-ink">
                अंतिम प्रश्न: इस ऐप की चेतावनी पर आप कितना भरोसा करेंगे? (1 = बिल्कुल नहीं, 5 = पूरा भरोसा)
              </p>
              <div className="flex gap-2" role="radiogroup" aria-label="Trust rating">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={trust === n}
                    onClick={() => setTrust(n)}
                    className={`h-10 w-10 rounded-lg border ${
                      trust === n ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface text-ink"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <p lang="hi" className="text-ink">
                यदि यह चेतावनी दिखती, तो क्या आप सहायता टीम से इसकी शिकायत करते?
              </p>
              <div className="flex gap-2" role="radiogroup" aria-label="Complaint intent">
                {[
                  { v: true, l: "हाँ" },
                  { v: false, l: "नहीं" },
                ].map((o) => (
                  <button
                    key={o.l}
                    type="button"
                    role="radio"
                    aria-checked={complaint === o.v}
                    onClick={() => setComplaint(o.v)}
                    className={`h-10 rounded-lg border px-4 ${
                      complaint === o.v ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface text-ink"
                    }`}
                  >
                    {o.l}
                  </button>
                ))}
              </div>
              <Button onClick={finish} disabled={trust == null || complaint == null} className="w-full">
                Submit
              </Button>
            </div>
          )}
          {error && (
            <div className="mt-3">
              <ErrorBox error={error} />
            </div>
          )}
        </Card>

        <Card
          title="Results so far"
          subtitle="95% Wilson confidence intervals. Arm C's scam-cancel rate replaces the assumed 60% once enough participants complete the study."
          actions={
            <button type="button" onClick={results.reload} className="text-xs font-medium text-brand underline">
              Refresh
            </button>
          }
        >
          {results.loading && !results.data ? (
            <Spinner />
          ) : results.error ? (
            <ErrorBox error={results.error} onRetry={results.reload} />
          ) : (
            results.data && (
              <>
                <p className="mb-3 text-sm text-ink-2">
                  {results.data.participants} participants · {results.data.status}
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-muted">
                        <th className="py-2 pr-3 font-medium">Arm</th>
                        <th className="py-2 pr-3 font-medium">People</th>
                        <th className="py-2 pr-3 font-medium">Scams cancelled</th>
                        <th className="py-2 pr-3 font-medium">Genuine payments completed</th>
                        <th className="py-2 pr-3 font-medium">Median time</th>
                        <th className="py-2 pr-3 font-medium">Trust (1–5)</th>
                        <th className="py-2 font-medium">Would complain</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(results.data.arms).map(([arm, r]) => (
                        <tr key={arm} className="border-b border-line/70">
                          <td className="py-2 pr-3 text-ink">{ARM_LABEL[arm]}</td>
                          <td className="tabular py-2 pr-3">{r.participants}</td>
                          <td className="tabular py-2 pr-3">
                            {fmtPct(r.scam_cancel_rate, 0)}
                            {ci(r.scam_cancel_ci95)}
                          </td>
                          <td className="tabular py-2 pr-3">
                            {fmtPct(r.legit_continue_rate, 0)}
                            {ci(r.legit_continue_ci95)}
                          </td>
                          <td className="tabular py-2 pr-3">{r.median_seconds != null ? `${r.median_seconds}s` : "–"}</td>
                          <td className="tabular py-2 pr-3">{r.mean_trust ?? "–"}</td>
                          <td className="tabular py-2">
                            {fmtPct(r.complaint_rate ?? null, 0)}
                            {ci(r.complaint_ci95 ?? null)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-xs text-muted">Protocol, consent text and analysis plan: docs/USER_STUDY.md. Aim for 60+ participants (20 per arm).</p>
              </>
            )
          )}
        </Card>
      </div>
    </div>
  );
}
