"use client";

import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, SimulationLinkDatum, SimulationNodeDatum } from "d3-force";
import { useMemo, useState } from "react";

import type { UpiScamGraph, WalletGraph } from "@/lib/types";

type GraphInput = WalletGraph | UpiScamGraph;

type N = SimulationNodeDatum & {
  id: string;
  label?: string;
  kind: string;
  entity_type?: string;
  risk_score?: number;
  risk_level?: string;
  focus: boolean;
  community: number;
  in_deg: number;
  comm_fanin: number;
  fwd_ratio: number;
  indicators?: string[];
};
type L = SimulationLinkDatum<N> & {
  count: number;
  amount: number;
  type: string;
  relation?: string;
  shared_indicator?: string;
  confidence?: number;
};

const W = 680;
const H = 430;

function nodeColor(n: N, inRing: boolean) {
  const t = n.entity_type || n.kind;
  if (n.focus) return { fill: "#002970", stroke: "#00BAF2" };
  if (t === "campaign") return { fill: "var(--critical)", stroke: "var(--critical-text)" };
  if (t === "incident") return { fill: "var(--series-2)", stroke: "var(--critical-text)" };
  if (t === "upi_id" || t === "qr_code" || t === "url" || t === "phone") {
    return { fill: "#00BAF2", stroke: "#002970" };
  }
  if (t === "agent") return { fill: "var(--series-2)", stroke: "var(--series-2)" };
  if (inRing) return { fill: "var(--series-1)", stroke: "var(--series-1)" };
  return { fill: "var(--surface)", stroke: "var(--ink-2)" };
}

/** Force-directed investigative network across wallets, UPI IDs, phones, URLs, QRs, incidents, and campaigns. */
export function NetworkGraph({ graph }: { graph: GraphInput }) {
  const [hover, setHover] = useState<N | null>(null);
  const titleName = "entity" in graph ? graph.entity : graph.wallet;

  const { nodes, links, focusCommunity } = useMemo(() => {
    const nodes: N[] = graph.nodes.map((n) => ({ ...n }));
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const links: L[] = graph.edges
      .filter((e) => byId.has(e.source) && byId.has(e.target))
      .map((e) => ({ ...e, source: byId.get(e.source)!, target: byId.get(e.target)! }));
    const sim = forceSimulation(nodes)
      .force("link", forceLink<N, L>(links).distance(64).strength(0.65))
      .force("charge", forceManyBody().strength(-165))
      .force("center", forceCenter(W / 2, H / 2))
      .force("collide", forceCollide(16))
      .stop();
    for (let i = 0; i < 260; i++) sim.tick();
    for (const n of nodes) {
      n.x = Math.max(22, Math.min(W - 22, n.x ?? W / 2));
      n.y = Math.max(22, Math.min(H - 22, n.y ?? H / 2));
    }
    const focus = nodes.find((n) => n.focus);
    return { nodes, links, focusCommunity: focus && focus.community >= 0 ? focus.community : null };
  }, [graph]);

  if (!nodes.length) return <p className="text-sm text-muted">No connections found in the current sliding window.</p>;
  const maxAmt = Math.max(...links.map((l) => l.amount), 1);

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full rounded-xl border border-line bg-surface-2"
        role="img"
        aria-label={`UPI relationship network around ${titleName}: ${nodes.length} entities, ${links.length} links`}
      >
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="16" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="var(--axis)" />
          </marker>
        </defs>

        {links.map((l, i) => {
          const s = l.source as N;
          const t = l.target as N;
          const rel = l.relation || l.type;
          const inRing = focusCommunity != null && s.community === focusCommunity && t.community === focusCommunity;
          const isIndicator = rel.startsWith("uses_") || rel.startsWith("linked_") || rel === "reported_in" || rel === "matches_campaign";
          return (
            <line
              key={i}
              x1={s.x}
              y1={s.y}
              x2={t.x}
              y2={t.y}
              markerEnd="url(#arrow)"
              strokeDasharray={isIndicator ? "4 3" : undefined}
              stroke={
                rel === "cash_out"
                  ? "var(--series-2)"
                  : isIndicator
                    ? "#00BAF2"
                    : inRing
                      ? "var(--series-1)"
                      : "var(--axis)"
              }
              strokeOpacity={0.85}
              strokeWidth={1 + 2.2 * Math.sqrt(Math.max(0, l.amount) / maxAmt)}
            />
          );
        })}

        {nodes.map((n) => {
          const t = n.entity_type || n.kind;
          const inRing = focusCommunity != null && n.community === focusCommunity;
          const { fill, stroke } = nodeColor(n, inRing);
          const shortLbl = (n.label || n.id).length > 18 ? `${(n.label || n.id).slice(0, 16)}…` : n.label || n.id;
          return (
            <g
              key={n.id}
              transform={`translate(${n.x},${n.y})`}
              onPointerEnter={() => setHover(n)}
              onPointerLeave={() => setHover(null)}
              tabIndex={0}
              onFocus={() => setHover(n)}
              onBlur={() => setHover(null)}
              className="cursor-pointer outline-none"
            >
              <circle r={15} fill="transparent" />
              {t === "agent" || t === "merchant" ? (
                <rect x={-6.5} y={-6.5} width={13} height={13} rx={2.5} fill={fill} stroke={stroke} strokeWidth={1.6} />
              ) : t === "upi_id" || t === "qr_code" || t === "url" || t === "phone" ? (
                <polygon points="0,-8 8,0 0,8 -8,0" fill={fill} stroke={stroke} strokeWidth={1.5} />
              ) : t === "incident" || t === "campaign" ? (
                <rect x={-8} y={-6} width={16} height={12} rx={6} fill={fill} stroke={stroke} strokeWidth={1.5} />
              ) : (
                <circle r={n.focus ? 8.5 : 6} fill={fill} stroke={stroke} strokeWidth={1.6} />
              )}
              {n.focus && <circle r={12.5} fill="none" stroke="#00BAF2" strokeWidth={2.2} />}
              {(n.focus || t === "campaign" || t === "upi_id") && (
                <text y={-15} textAnchor="middle" className="fill-ink text-[10px] font-semibold">
                  {shortLbl}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hover && (
        <div className="pointer-events-none absolute left-2 top-2 max-w-xs rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-raised">
          <div className="font-semibold text-ink">{hover.label || hover.id}</div>
          <div className="text-ink-2">
            {(hover.entity_type || hover.kind).replace("_", " ")}
            {hover.risk_score != null ? ` · signal ${(hover.risk_score * 100).toFixed(0)}%` : ""}
          </div>
          {hover.in_deg > 0 && (
            <div className="tabular text-ink-2">
              inbound senders (14d): <span className="text-ink">{hover.in_deg}</span> · fwd {hover.fwd_ratio.toFixed(2)}
            </div>
          )}
          {hover.indicators && hover.indicators.length > 0 && (
            <div className="mt-0.5 text-[11px] text-muted">{hover.indicators.slice(0, 3).join(", ")}</div>
          )}
        </div>
      )}

      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-2">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-brand ring-2 ring-brand-2" /> Focus entity
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-series-1" /> Connected wallet / ring
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rotate-45 bg-brand-2" /> UPI ID / QR / URL / Phone
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-3.5 rounded-full bg-critical" /> Incident / Scam Campaign
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-series-2" /> Payout Point / Merchant
        </span>
      </div>
    </div>
  );
}
