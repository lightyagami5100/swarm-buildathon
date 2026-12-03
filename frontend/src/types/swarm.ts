export type AudiencePreset =
  | "saas_buyers"
  | "ecommerce"
  | "students"
  | "devtools"
  | "pakistan_smb"
  | "custom";
export type DeviceType = "desktop" | "mobile";
export type DeviceMix = "balanced" | "mobile_first" | "desktop_only";
export type StrictnessLevel = "lenient" | "realistic" | "brutal";
export type MarketContext = "global" | "pakistan" | "us_eu";
export type ConversionGoal = "signup" | "purchase" | "book_demo" | "waitlist";
export type PatienceLevel = "low" | "medium" | "high";
export type BounceStage = "hero" | "navigation_trust" | "pricing_cta";
export type PersonaStatus = "CONVERTED" | "BOUNCED";
export type PriorityLevel = "HIGH" | "MEDIUM" | "LOW";

export interface SimulateRequest {
  url: string;
  audience_preset: AudiencePreset;
  custom_audience_prompt?: string;
  swarm_size?: number;
  device_mix?: DeviceMix;
  strictness?: StrictnessLevel;
  market_context?: MarketContext;
  conversion_goal?: ConversionGoal;
  demo_mode?: boolean;
  what_if_override?: string;
}

export interface PersonaTrace {
  persona_id: string;
  persona_name: string;
  persona_role: string;
  device: DeviceType;
  patience?: PatienceLevel;
  goal?: string;
  status: PersonaStatus;
  bounce_stage?: BounceStage | null;
  sentiment_score: number;
  raw_thought: string;
  friction_point: string;
}

export interface FixRecommendation {
  priority: PriorityLevel;
  area: string;
  issue_summary: string;
  before_example: string;
  after_suggestion: string;
  code_snippet?: string | null;
  affected_personas_count: number;
  estimated_lift_pct?: number;
}

export interface DiagnosticScores {
  clarity: number;
  trust: number;
  pricing_cta: number;
  mobile_ux: number;
  speed_vitals: number;
  overall_grade: string;
}

export interface FunnelCounts {
  landed: number;
  passed_hero: number;
  passed_trust: number;
  converted: number;
}

export interface SwarmReport {
  report_id: string;
  target_url: string;
  audience_preset: string;
  capture_mode: "playwright" | "html_fallback";
  simulation_mode: "gemini" | "demo";
  swarm_size?: number;
  device_mix?: DeviceMix;
  strictness?: StrictnessLevel;
  market_context?: MarketContext;
  conversion_goal?: ConversionGoal;
  load_time_ms: number;
  total_duration_ms?: number | null;
  page_title: string;
  executive_summary: string;
  conversion_rate: number;
  funnel_counts: FunnelCounts;
  diagnostic_scores?: DiagnosticScores | null;
  h1_headings?: string[];
  ctas?: string[];
  pricing_snippets?: string[];
  trust_signals?: string[];
  console_errors?: string[];
  persona_traces: PersonaTrace[];
  recommendations: FixRecommendation[];
  desktop_screenshot_b64?: string | null;
  desktop_scroll_screenshot_b64?: string | null;
  mobile_screenshot_b64?: string | null;
  created_at: string;
}

export interface PersonaRosterItem {
  persona_id: string;
  persona_name: string;
  persona_role: string;
  device: DeviceType;
  patience?: PatienceLevel;
}

export interface ReportSummary {
  report_id: string;
  target_url: string;
  audience_preset: string;
  capture_mode: "playwright" | "html_fallback";
  simulation_mode: "gemini" | "demo";
  conversion_rate: number;
  load_time_ms: number;
  page_title: string;
  created_at: string;
}

export interface StatusPayload {
  step: "capturing" | "personas" | "synthesizing";
  message: string;
  roster?: PersonaRosterItem[];
}

export interface CaptureReadyPayload {
  load_time_ms: number;
  capture_mode: "playwright" | "html_fallback";
  page_title: string;
  final_url: string;
  desktop_screenshot_b64?: string | null;
  desktop_scroll_screenshot_b64?: string | null;
  mobile_screenshot_b64?: string | null;
  h1_headings?: string[];
  ctas?: string[];
  pricing_snippets?: string[];
  trust_signals?: string[];
  console_errors?: string[];
  console_errors_count?: number;
}

export interface StreamErrorPayload {
  code: string;
  message: string;
}

export interface InterviewMessage {
  role: "user" | "persona";
  content: string;
}

export interface InterviewRequest {
  persona_name: string;
  persona_role: string;
  device: DeviceType;
  patience?: PatienceLevel;
  goal?: string;
  status: PersonaStatus;
  bounce_stage?: BounceStage | null;
  raw_thought: string;
  friction_point: string;
  target_url: string;
  page_title?: string;
  h1_headings?: string[];
  ctas?: string[];
  pricing_snippets?: string[];
  history?: InterviewMessage[];
  question: string;
  demo_mode?: boolean;
}

export interface InterviewResponse {
  reply: string;
  would_convert_if: string;
  simulation_mode: "gemini" | "demo";
}
