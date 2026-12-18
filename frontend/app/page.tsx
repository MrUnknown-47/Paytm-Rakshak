"use client";

import Link from "next/link";

import { Card, Spinner, StatTile, useApi } from "@/components/ui";
import { api, fmtINR, fmtPct } from "@/lib/api";

interface Impact {
  model_version: string;
  offline: {
    model?: { pr_auc: number; recall_at_1pct_fpr: number };
    system?: { precision: number; recall: number; false_positive_rate: number; alerts_per_day: number };
    business?: { victim_loss_flagged_share: number; estimated_prevented_bdt: number };
  };
  live: { scams_averted: number; alerts_total: number };
  latency_ms: { p95: number | null };
}

const FLOW = [
  { k: "Input", t: "UPI payment check", d: "Pre-payment safety assistant calls /score before money leaves the bank." },
  { k: "Features", t: "Point-in-time signals", d: "Velocity, novelty, SIM swap, UPI PIN reset, QR/Collect rail & geo change." },
  { k: "Detectors", t: "6 plug-in detectors", d: "Rules · Isolation Forest · LightGBM · Graph · Payout · UPI Scam." },
  { k: "Policy", t: "YAML policy engine", d: "Auditable rules convert calibrated scores into ALLOW / WARN / HOLD." },
  { k: "Explain", t: "Verified Hindi & English", d: "Factual reason codes + TreeSHAP attribution + Hindi voice caution." },
  { k: "Investigate", t: "Graph & AI copilot", d: "UPI Scam Relationship Graph and SOP-grounded case investigation." },
  { k: "Recover & Learn", t: "Help desk & feedback", d: "Post-fraud checklist (1930 / cybercrime.gov.in) and model retraining labels." },
];

const CHECK = "M5 12l5 5L20 7";

const PILLARS = [
  {
    title: "Trustworthy & Safe by Design",
    icon: "M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6l7-3zM9 12l2 2 4-4",
    items: [
      "100% synthetic UPI & customer dataset — no real PII or bank hooks",
      "Never requests OTP, UPI PIN, MPIN, CVV, passwords or recovery codes",
      "The AI explains investigative signals; human analysts decide HOLD releases",
      "Fairness audit across region, age, KYC tier, persona & tenure",
    ],
  },
  {
    title: "Built for Indian UPI Fraud Patterns",
    icon: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M8 10v4M16 16v4",
    items: [
      "Detects fake screenshots, unverified QRs, collect scams & support impersonation",
      "Natural Devanagari Hindi warnings + browser voice caution with text fallback",
      "Hot-reloadable YAML rules & policy thresholds with versioned model registry",
      "Multi-entity UPI Scam Relationship Graph (VPAs, phones, URLs, QRs, campaigns)",
    ],
  },
  {
    title: "Resilient & Production-Minded",
    icon: "M22 12h-4l-3 9L9 3l-3 9H2",
    items: [
      "LLM unavailable → deterministic evidence-grounded case & Q&A fallbacks",
      "Model unavailable → rules + UPI detector continue in flagged degraded mode",
      "Idempotent scoring, tamper-evident audit trail, rate limits & /health/ready",
      "Optional Redis shared online state with seamless single-node memory fallback",
    ],
  },
];

function Glyph({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export default function Home() {
  const { data, loading } = useApi(() => api<Impact>("/metrics/impact", { role: "analyst" }));
  const m = data?.offline;

  return (
    <div className="space-y-12">
      {/* ---------------- hero ---------------- */}
      <section className="relative overflow-hidden rounded-3xl border border-line bg-surface shadow-raised">
        <div className="bg-dots pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" aria-hidden />
        <div className="relative grid gap-10 p-6 sm:p-10 lg:grid-cols-[1.25fr_1fr] lg:items-center">
          <div>
            <p className="inline-flex flex-wrap items-center gap-2 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-2" aria-hidden />
              Paytm Rakshak · Paytm Hackathon Prototype
            </p>
            <h1 className="mt-5 text-3xl font-bold leading-[1.12] tracking-tight text-ink sm:text-5xl">
              Your AI-powered shield against <span className="text-gradient">digital payment fraud</span>.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-2">
              Paytm Rakshak is an AI-powered UPI fraud prevention and investigation platform that detects suspicious
              payment behaviour, explains financial risks in understandable Hindi and English, helps users make safer
              payment decisions, and supports structured fraud investigation.
            </p>
            <ul className="mt-5 grid max-w-xl gap-2 text-sm text-ink sm:grid-cols-3">
              {["Why was it flagged?", "Which UPI signals fired?", "What safe action next?"].map((q) => (
                <li key={q} className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/80 px-3 py-2">
                  <Glyph d={CHECK} className="h-4 w-4 shrink-0 text-brand" />
                  {q}
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/customer" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-brand-ink shadow-raised transition hover:brightness-110 active:scale-[0.98]">
                Try UPI Safety Assistant
                <Glyph d="M5 12h14M13 6l6 6-6 6" className="h-4 w-4" />
              </Link>
              <Link href="/graph" className="inline-flex min-h-10 items-center rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink shadow-card transition hover:border-brand/40 hover:bg-surface-2">
                Explore Scam Graph
              </Link>
              <Link href="/analyst" className="inline-flex min-h-10 items-center rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink shadow-card transition hover:border-brand/40 hover:bg-surface-2">
                Analyst Console
              </Link>
              <Link href="/response" className="inline-flex min-h-10 items-center rounded-xl px-3 py-2.5 text-sm font-medium text-ink-2 transition hover:text-brand">
                Post-Fraud Help Desk →
              </Link>
            </div>
          </div>

          {/* Pre-payment UPI scam interruption preview in Hindi */}
          <div className="relative mx-auto w-full max-w-sm">
            <div className="absolute -inset-6 rounded-[2.5rem] bg-gradient-to-br from-brand-2/25 via-transparent to-warning/20 blur-2xl" aria-hidden />
            <figure className="relative rounded-[1.75rem] border border-line bg-surface p-5 shadow-float">
              <figcaption className="flex flex-wrap items-center justify-between gap-1 text-xs text-muted">
                <span className="font-semibold text-ink-2">Priya&apos;s pre-payment check</span>
                <span>UPI user · Mumbai (Synthetic)</span>
              </figcaption>
              <div className="mt-4 rounded-2xl bg-surface-2 p-3 text-sm text-ink-2">
                Caller claims she won ₹50,000 and pressures her to approve a <strong className="text-ink">₹2,000 fee</strong> to{" "}
                <code className="text-xs font-medium text-ink">prize-claim913@okaxis</code>.
              </div>
              <div className="mt-3 rounded-2xl border border-warning/50 bg-warning-soft p-4">
                <div className="flex items-start justify-between gap-2">
                  <span lang="hi" className="text-sm font-semibold leading-snug text-ink">
                    सावधान! यह लेन-देन संदिग्ध लग रहा है। आगे बढ़ने से पहले प्राप्तकर्ता की पुष्टि करें।
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-warning/50 bg-surface px-2 py-0.5 text-xs font-semibold text-warning-text">
                    <span aria-hidden>!</span>Warn
                  </span>
                </div>
                <ul lang="hi" className="mt-2 space-y-1 text-xs text-ink-2">
                  <li>• पिछले 24 घंटों में कई नए लोगों ने इस UPI ID पर पैसे भेजे हैं</li>
                  <li>• अनजान UPI ID पर गोल राशि भेजना इनाम घोटाले में देखा जाता है</li>
                  <li>• आपने पहले कभी इस UPI ID पर पैसे नहीं भेजे हैं</li>
                </ul>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-2xl bg-good-soft px-3 py-2 text-xs font-semibold text-good-text">
                <Glyph d={CHECK} className="h-4 w-4 shrink-0" />
                Priya cancels safely. Analysts inspect the linked UPI relationship graph.
              </div>
            </figure>
          </div>
        </div>
      </section>

      {/* ---------------- key results ---------------- */}
      <section aria-labelledby="results-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="results-title" className="text-xs font-semibold uppercase tracking-wider text-muted">
            Metrics on synthetic held-out UPI evaluation window
          </h2>
          <Link href="/dashboard" className="text-xs font-medium text-brand hover:underline">
            View fairness &amp; ROI breakdown →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {loading ? <Spinner /> : (
            <>
              <StatTile label="PR-AUC (synthetic test)" value={m?.model ? m.model.pr_auc.toFixed(3) : "–"} hint="LightGBM + Platt" />
              <StatTile label="Fraud caught" value={fmtPct(m?.system?.recall)} hint={`precision ${fmtPct(m?.system?.precision)}`} />
              <StatTile label="Legit flagged (FPR)" value={fmtPct(m?.system?.false_positive_rate, 2)} hint="low user friction" />
              <StatTile label="Victim loss flagged" value={fmtPct(m?.business?.victim_loss_flagged_share)} hint={`est. ${fmtINR(m?.business?.estimated_prevented_bdt)} prevented`} />
              <StatTile label="Scoring latency p95" value={data?.latency_ms.p95 != null ? `${data.latency_ms.p95} ms` : "–"} hint="live, this server" />
            </>
          )}
        </div>
      </section>

      {/* ---------------- pipeline ---------------- */}
      <section aria-labelledby="flow-title">
        <div className="mb-4">
          <h2 id="flow-title" className="text-xl font-semibold tracking-tight text-ink">How Paytm Rakshak works end to end</h2>
          <p className="text-sm text-muted">Pre-Payment Signal Scoring → Policy → Bilingual Explanation → Investigation &amp; Recovery</p>
        </div>
        <div className="relative">
          <div className="absolute inset-x-0 top-[1.1rem] hidden h-px bg-gradient-to-r from-transparent via-brand-2/50 to-transparent lg:block" aria-hidden />
          <ol className="relative grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
            {FLOW.map((s, i) => (
              <li key={s.k} className="flex flex-col">
                <span className="mb-3 grid h-9 w-9 place-items-center rounded-full border border-brand/30 bg-surface text-sm font-semibold text-brand shadow-card">
                  {i + 1}
                </span>
                <div className="flex-1 rounded-2xl border border-line bg-surface p-3.5 shadow-card transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-raised">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-brand">{s.k}</div>
                  <div className="mt-1 text-sm font-semibold text-ink">{s.t}</div>
                  <div className="mt-1 text-xs leading-relaxed text-ink-2">{s.d}</div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------- pillars ---------------- */}
      <section className="grid gap-4 md:grid-cols-3">
        {PILLARS.map((p) => (
          <Card key={p.title}>
            <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand">
              <Glyph d={p.icon} />
            </div>
            <h2 className="font-semibold tracking-tight text-ink">{p.title}</h2>
            <ul className="mt-3 space-y-2 text-sm text-ink-2">
              {p.items.map((it) => (
                <li key={it} className="flex gap-2">
                  <Glyph d={CHECK} className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  {it}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </section>
    </div>
  );
}
