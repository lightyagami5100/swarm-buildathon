"""Pydantic v2 data models for Synthetic User Swarm."""

from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field, model_validator

AudiencePreset = Literal[
    "saas_buyers",
    "ecommerce",
    "students",
    "devtools",
    "pakistan_smb",
    "custom",
]
DeviceType = Literal["desktop", "mobile"]
DeviceMix = Literal["balanced", "mobile_first", "desktop_only"]
StrictnessLevel = Literal["lenient", "realistic", "brutal"]
MarketContext = Literal["global", "pakistan", "us_eu"]
ConversionGoal = Literal["signup", "purchase", "book_demo", "waitlist"]
PatienceLevel = Literal["low", "medium", "high"]
BounceStage = Literal["hero", "navigation_trust", "pricing_cta"]
PersonaStatus = Literal["CONVERTED", "BOUNCED"]
PriorityLevel = Literal["HIGH", "MEDIUM", "LOW"]


class SimulateRequest(BaseModel):
    """Incoming simulation request payload."""

    url: str = Field(..., min_length=4, max_length=2048)
    audience_preset: AudiencePreset = "saas_buyers"
    custom_audience_prompt: Optional[str] = Field(default=None, max_length=1000)
    swarm_size: int = Field(default=10, ge=3, le=15)
    device_mix: DeviceMix = "balanced"
    strictness: StrictnessLevel = "realistic"
    market_context: MarketContext = "global"
    conversion_goal: ConversionGoal = "signup"
    demo_mode: bool = False
    what_if_override: Optional[str] = Field(default=None, max_length=1200)


class PersonaProfile(BaseModel):
    """Synthetic user persona definition."""

    id: str
    name: str
    role: str
    device: DeviceType
    patience: PatienceLevel
    budget_sensitivity: PatienceLevel = "medium"
    goal: str
    dealbreaker: str


class PersonaDecision(BaseModel):
    """Structured output schema returned by Gemini for a single persona."""

    status: PersonaStatus
    bounce_stage: Optional[BounceStage] = None
    sentiment_score: int = Field(ge=1, le=10)
    raw_thought: str = Field(..., min_length=5, max_length=500)
    friction_point: str = Field(..., min_length=3, max_length=400)

    @model_validator(mode="after")
    def validate_bounce_stage(self) -> "PersonaDecision":
        if self.status == "CONVERTED":
            self.bounce_stage = None
        elif self.bounce_stage is None:
            self.bounce_stage = "pricing_cta"
        return self


class PersonaTrace(BaseModel):
    """Completed evaluation trace for one persona."""

    persona_id: str
    persona_name: str
    persona_role: str
    device: DeviceType
    patience: Optional[PatienceLevel] = None
    goal: Optional[str] = None
    status: PersonaStatus
    bounce_stage: Optional[BounceStage] = None
    sentiment_score: int = Field(ge=1, le=10)
    raw_thought: str
    friction_point: str


class FixRecommendation(BaseModel):
    """Actionable Before/After UX or copy recommendation."""

    priority: PriorityLevel
    area: str
    issue_summary: str
    before_example: str
    after_suggestion: str
    code_snippet: Optional[str] = None
    affected_personas_count: int = Field(ge=0, le=15)
    estimated_lift_pct: Optional[int] = Field(default=None, ge=1, le=60)


class SynthesisOutput(BaseModel):
    """Structured output schema for the Stage 3 Aggregator & Fixer Agent."""

    executive_summary: str = Field(..., min_length=10, max_length=600)
    recommendations: list[FixRecommendation] = Field(..., min_length=1, max_length=3)


class DiagnosticScores(BaseModel):
    """Deterministic 5-axis UX diagnostic scorecard (0-100)."""

    clarity: int = Field(ge=0, le=100)
    trust: int = Field(ge=0, le=100)
    pricing_cta: int = Field(ge=0, le=100)
    mobile_ux: int = Field(ge=0, le=100)
    speed_vitals: int = Field(ge=0, le=100)
    overall_grade: str


class CapturedPage(BaseModel):
    """Stage 1 single-instance page capture payload."""

    url: str
    final_url: str
    capture_mode: Literal["playwright", "html_fallback"]
    load_time_ms: int = Field(ge=0)
    title: str = ""
    meta_description: str = ""
    h1_headings: list[str] = Field(default_factory=list)
    ctas: list[str] = Field(default_factory=list)
    pricing_snippets: list[str] = Field(default_factory=list)
    trust_signals: list[str] = Field(default_factory=list)
    visible_text: str = ""
    console_errors: list[str] = Field(default_factory=list)
    desktop_screenshot_b64: Optional[str] = None
    desktop_scroll_screenshot_b64: Optional[str] = None
    mobile_screenshot_b64: Optional[str] = None


class SwarmReport(BaseModel):
    """Full persisted focus-group simulation report."""

    report_id: str
    target_url: str
    audience_preset: str
    capture_mode: Literal["playwright", "html_fallback"]
    simulation_mode: Literal["gemini", "demo"] = "gemini"
    swarm_size: int = 10
    device_mix: DeviceMix = "balanced"
    strictness: StrictnessLevel = "realistic"
    market_context: MarketContext = "global"
    conversion_goal: ConversionGoal = "signup"
    load_time_ms: int
    total_duration_ms: Optional[int] = None
    page_title: str = ""
    executive_summary: str = ""
    conversion_rate: float
    funnel_counts: dict[str, int]
    diagnostic_scores: Optional[DiagnosticScores] = None
    h1_headings: list[str] = Field(default_factory=list)
    ctas: list[str] = Field(default_factory=list)
    pricing_snippets: list[str] = Field(default_factory=list)
    trust_signals: list[str] = Field(default_factory=list)
    console_errors: list[str] = Field(default_factory=list)
    persona_traces: list[PersonaTrace]
    recommendations: list[FixRecommendation]
    desktop_screenshot_b64: Optional[str] = None
    desktop_scroll_screenshot_b64: Optional[str] = None
    mobile_screenshot_b64: Optional[str] = None
    created_at: str


class ReportSummary(BaseModel):
    """Compact summary for dashboard history sidebar."""

    report_id: str
    target_url: str
    audience_preset: str
    capture_mode: Literal["playwright", "html_fallback"]
    simulation_mode: Literal["gemini", "demo"] = "gemini"
    conversion_rate: float
    load_time_ms: int
    page_title: str = ""
    created_at: str


class InterviewMessage(BaseModel):
    """Single message turn in a 1-on-1 persona interview."""

    role: Literal["user", "persona"]
    content: str


class InterviewRequest(BaseModel):
    """Follow-up 1-on-1 user research interview payload for any evaluated persona."""

    persona_name: str
    persona_role: str
    device: DeviceType
    patience: Optional[PatienceLevel] = "medium"
    goal: Optional[str] = ""
    status: PersonaStatus
    bounce_stage: Optional[BounceStage] = None
    raw_thought: str
    friction_point: str
    target_url: str
    page_title: str = ""
    h1_headings: list[str] = Field(default_factory=list)
    ctas: list[str] = Field(default_factory=list)
    pricing_snippets: list[str] = Field(default_factory=list)
    history: list[InterviewMessage] = Field(default_factory=list)
    question: str = Field(..., min_length=2, max_length=600)
    demo_mode: bool = False


class InterviewLLMOutput(BaseModel):
    """Structured response from Gemini for a persona interview turn."""

    reply: str = Field(..., min_length=5, max_length=700)
    would_convert_if: str = Field(..., min_length=5, max_length=300)


class InterviewResponse(BaseModel):
    """Returned 1-on-1 persona interview response."""

    reply: str
    would_convert_if: str
    simulation_mode: Literal["gemini", "demo"] = "gemini"
