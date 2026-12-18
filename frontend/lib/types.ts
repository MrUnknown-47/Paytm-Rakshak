export type Decision = "ALLOW" | "WARN" | "HOLD";

export interface SignalOut {
  detector: string;
  score: number;
  ok: boolean;
  reason_codes: string[];
}

export interface LangMessage {
  title: string;
  body: string;
  reasons: string[];
}

export interface UpiContext {
  payment_rail?: string;
  upi_id?: string;
  qr_id?: string;
  qr_verified?: boolean;
  screenshot_claimed?: boolean;
  support_impersonation?: boolean;
  phishing_url?: string;
  phone_indicator?: string;
}

export interface ScoreResponse {
  transaction_id: string;
  decision: Decision;
  policy_decision?: Decision;
  mode?: "shadow" | "warn" | "enforce";
  risk_score: number;
  signals: SignalOut[];
  reason_codes: string[];
  customer_message: { en: LangMessage; hi: LangMessage };
  model_version: string;
  policy_version: number;
  policy: { matched: string; variables: Record<string, number>; overrides: string[] };
  latency_ms: number;
  degraded: boolean;
  degraded_reasons: string[];
  alert_id?: number;
  upi_context?: UpiContext;
}

export interface DemoCustomer {
  id: string;
  name: string;
  persona: string;
  division: string;
  age_band: string;
  kyc_level: number;
  home_geo: string;
  device_id: string | null;
  typical_amount: number | null;
  phone: string;
}

export interface Scenario {
  key: string;
  title: string;
  description: string;
  expected: string;
  payment_rail?: string;
  title_hi?: string;
  story_hi?: string;
}

export interface ScenarioRun {
  scenario: string;
  setup: string[];
  setup_hi?: string[];
  transaction: TxPayload;
}

export interface TxPayload {
  type: string;
  amount: number;
  sender: string;
  receiver: string;
  device_id?: string | null;
  geo_cell?: string | null;
  channel?: string;
  on_call?: boolean;
  payment_rail?: string;
  upi_id?: string;
  qr_verified?: boolean;
  qr_id?: string;
  screenshot_claimed?: boolean;
  support_impersonation?: boolean;
  phishing_url?: string;
  phone_indicator?: string;
}

export interface AlertSummary {
  id: number;
  tx_id: string;
  created_at: number;
  tx_ts: number;
  tx_type: string;
  sender: string;
  receiver: string;
  amount: number;
  decision: Decision;
  risk_score: number;
  reason_codes: string[];
  status: string;
  label: string | null;
  customer_action: string | null;
  source: string;
  appealed_at?: number | null;
  appeal_note?: string | null;
}

export interface Contribution {
  feature: string;
  value: number | string | null;
  contribution: number;
}

export interface StoredSignal {
  detector: string;
  score: number;
  ok: boolean;
  reason_codes: string[];
  details: { contributions?: Contribution[]; hits?: string[]; [k: string]: unknown };
}

export interface CaseDetail extends AlertSummary {
  signals: Record<string, StoredSignal>;
  features: Record<string, number>;
  upi_context?: UpiContext;
  model_version: string;
  policy_version: number;
  reasons: { code: string; en: string; hi: string }[];
  sender_profile: Record<string, unknown>;
  receiver_profile: Record<string, unknown>;
  related: {
    count: number;
    same_receiver: number;
    total_amount_inr?: number;
    total_amount_bdt: number;
    confirmed_fraud: number;
    items: AlertSummary[];
  };
  audit: { ts: number; actor: string; event: string; payload: Record<string, unknown> }[];
  ground_truth_scenario: string | null;
}

export interface Narrative {
  summary: string;
  what_happened: string;
  why_risky: { point: string; evidence: string[] }[];
  recommended_actions: string[];
  citations: string[];
  source: "llm" | "template";
  model?: string;
  fallback_reason?: string;
  cached?: boolean;
}

export interface GraphNode {
  id: string;
  label?: string;
  kind: string;
  entity_type?: string;
  risk_score?: number;
  risk_level?: "high" | "medium" | "low";
  community: number;
  in_deg: number;
  comm_fanin: number;
  comm_cashout: number;
  fwd_ratio: number;
  focus: boolean;
  indicators?: string[];
}

export interface GraphEdge {
  source: string;
  target: string;
  count: number;
  amount: number;
  type: string;
  relation?: string;
  shared_indicator?: string;
  confidence?: number;
}

export interface WalletGraph {
  wallet: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  snapshot: Record<string, number> | null;
}

export interface UpiScamGraph {
  entity: string;
  focus_wallet: string;
  hops: number;
  nodes: GraphNode[];
  edges: GraphEdge[];
  incidents: {
    alert_id: number;
    tx_id: string;
    decision: Decision;
    status: string;
    amount_inr: number;
    risk_score: number;
    campaign: string;
    upi_id: string;
    reason_codes: string[];
    tx_ts: number;
  }[];
  shared_indicators: { type: string; value: string; confidence: number; entity: string }[];
  snapshot: Record<string, number> | null;
  disclaimer: string;
}

export interface UpiEntitySummary {
  entity_id: string;
  upi_id: string;
  decision: Decision;
  risk_score: number;
  risk_level: "high" | "medium" | "low";
  campaign_id: string;
  campaign_name: string;
  sample_alert_id: number | null;
  amount_inr: number;
  indicators: string[];
}

export interface PostFraudGuideResponse {
  incident_type: { key: string; en: string; hi: string };
  language: "en" | "hi";
  chronological_summary: { step: number; stage: string; detail: string }[];
  organized_evidence: { item: string; collected: boolean; value: string }[];
  next_steps: { priority: string; title: string; detail: string }[];
  incident_brief_text: string;
  security_reminder: string;
  security_reminder_bilingual: { en: string; hi: string };
  disclaimer: string;
  disclaimer_bilingual: { en: string; hi: string };
  never_request_credentials: boolean;
  stored_in_db: boolean;
}
