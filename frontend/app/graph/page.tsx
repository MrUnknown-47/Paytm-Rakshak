"use client";

import Link from "next/link";
import { FormEvent, Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

import { NetworkGraph } from "@/components/NetworkGraph";
import { Button, Card, DecisionBadge, ErrorBox, PageHeader, Pill, Spinner, useApi } from "@/components/ui";
import { api, fmtINR, fmtTime } from "@/lib/api";
import type { UpiEntitySummary, UpiScamGraph } from "@/lib/types";

interface DirectoryResponse {
  entities: UpiEntitySummary[];
  entity_types: string[];
  disclaimer: string;
}

function GraphContent() {
  const sp = useSearchParams();
  const initialQuery = sp.get("entity") || "";
  const directory = useApi(() => api<DirectoryResponse>("/graph/upi", { role: "analyst" }));
  const [selected, setSelected] = useState(initialQuery);
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [hops, setHops] = useState(2);

  const target = selected || directory.data?.entities?.[0]?.entity_id || "";
  const graph = useApi(
    () => (target ? api<UpiScamGraph>(`/graph/upi/${encodeURIComponent(target)}?hops=${hops}`, { role: "analyst" }) : Promise.resolve(null)),
    [target, hops],
  );

  function submitSearch(e: FormEvent) {
    e.preventDefault();
    const clean = searchInput.trim();
    if (clean) setSelected(clean);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Investigative Analytics · UPI Relationship Graph"
        title="UPI Scam Relationship Graph"
        description="Explore investigative links across UPI IDs, phone indicators, phishing URLs, QR identifiers, beneficiary wallets, incidents, and scam campaigns."
        actions={
          <form onSubmit={submitSearch} className="flex flex-wrap items-center gap-2">
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Wallet, UPI ID, INC-id, or QR..."
              aria-label="Entity identifier"
              className="min-w-56 px-3 py-2 text-sm"
            />
            <select
              aria-label="Hop depth"
              value={hops}
              onChange={(e) => setHops(Number(e.target.value))}
              className="px-2.5 py-2 text-sm"
            >
              <option value={1}>1-hop</option>
              <option value={2}>2-hop</option>
              <option value={3}>3-hop</option>
            </select>
            <Button type="submit">Inspect</Button>
          </form>
        }
      />

      <div className="rounded-2xl border border-warning/50 bg-warning-soft px-4 py-3 text-sm text-ink" role="note">
        <strong className="text-warning-text">Investigative boundary:</strong>{" "}
        {graph.data?.disclaimer ??
          directory.data?.disclaimer ??
          "Graph connections reflect investigative risk signals and shared indicators — not proof of common ownership, collusion, or criminal activity."}
      </div>

      <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
        <Card
          title="Flagged UPI Entities & Rings"
          subtitle="Select an entity to load shared indicators, campaigns, and incident history."
        >
          {directory.loading ? (
            <Spinner label="Loading flagged entities" />
          ) : directory.error ? (
            <ErrorBox error={directory.error} onRetry={directory.reload} />
          ) : (
            <div className="max-h-[34rem] space-y-2 overflow-y-auto pr-1">
              {directory.data?.entities.map((ent) => {
                const active = target === ent.entity_id || target === ent.upi_id;
                return (
                  <button
                    key={`${ent.entity_id}-${ent.campaign_id}`}
                    type="button"
                    onClick={() => {
                      setSelected(ent.entity_id);
                      setSearchInput(ent.entity_id);
                    }}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      active ? "border-brand bg-brand-soft shadow-card" : "border-line bg-surface hover:bg-surface-2"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-ink">{ent.entity_id}</span>
                      <DecisionBadge decision={ent.decision} />
                    </div>
                    <div className="mt-1 truncate text-xs font-medium text-brand">{ent.upi_id}</div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-ink-2">
                      <span>{ent.campaign_name}</span>
                      <span className="tabular font-semibold">{(ent.risk_score * 100).toFixed(0)}%</span>
                    </div>
                    {ent.indicators.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {ent.indicators.slice(0, 3).map((ind) => (
                          <Pill key={ind}>{ind.replace("R_", "")}</Pill>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card
            title={`Relationship Network${target ? `: ${target}` : ""}`}
            subtitle={
              graph.data
                ? `${graph.data.nodes.length} connected entities · ${graph.data.edges.length} relationship signals · ${hops}-hop window`
                : "Hover any node for entity type, risk signal, and shared indicators."
            }
          >
            {graph.loading ? (
              <Spinner label="Building multi-entity graph" />
            ) : graph.error ? (
              <ErrorBox error={graph.error} onRetry={graph.reload} />
            ) : graph.data ? (
              <NetworkGraph graph={graph.data} />
            ) : (
              <p className="text-sm text-muted">Select an entity from the left list or search above.</p>
            )}
          </Card>

          {graph.data && (
            <div className="grid gap-4 md:grid-cols-2">
              <Card
                title="Shared Indicators & Edge Confidence"
                subtitle="Observed handles, phones, QRs, URLs, and heuristic confidence (not proof)."
              >
                <div className="space-y-2">
                  {graph.data.edges
                    .filter((e) => (e.relation || e.type) !== "cash_in")
                    .slice(0, 10)
                    .map((e, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface-2/60 px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-mono text-ink">{e.source}</span>{" "}
                          <span className="text-muted">→ [{e.relation || e.type}] →</span>{" "}
                          <span className="break-all font-mono text-ink">{e.target}</span>
                          {e.shared_indicator && (
                            <div className="truncate text-[11px] text-ink-2">Indicator: {e.shared_indicator}</div>
                          )}
                        </div>
                        <Pill tone="brand">{Math.round((e.confidence ?? 0.65) * 100)}% conf</Pill>
                      </div>
                    ))}
                  {graph.data.edges.length === 0 && <p className="text-sm text-muted">No relationship edges in window.</p>}
                </div>
              </Card>

              <Card title="Linked Incident History" subtitle="Alerts referencing connected accounts or UPI indicators.">
                <div className="space-y-2">
                  {graph.data.incidents.map((inc) => (
                    <div key={inc.alert_id} className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link href={`/analyst/cases/${inc.alert_id}`} className="font-semibold text-brand underline">
                            Case #{inc.alert_id}
                          </Link>
                          <DecisionBadge decision={inc.decision} />
                          <span className="text-muted">{fmtTime(inc.tx_ts)}</span>
                        </div>
                        <div className="mt-0.5 truncate text-ink-2">
                          {inc.upi_id} · {inc.campaign}
                        </div>
                      </div>
                      <span className="tabular font-semibold text-ink">{fmtINR(inc.amount_inr)}</span>
                    </div>
                  ))}
                  {graph.data.incidents.length === 0 && (
                    <p className="text-sm text-muted">No historical alert incidents attached to this node yet.</p>
                  )}
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function GraphExplorerPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
      <GraphContent />
    </Suspense>
  );
}
