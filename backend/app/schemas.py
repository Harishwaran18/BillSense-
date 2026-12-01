from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.extraction.schema import BillCategory, BillExtraction

Tone = Literal["firm", "polite", "urgent"]
ArtifactKind = Literal["negotiation_script", "cancellation_letter"]


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(default="", max_length=120)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    email: EmailStr
    full_name: str
    tier: str
    free_audits_used: int
    free_audits_remaining: int
    monitoring_enabled: bool
    subscription_renews_at: datetime | None = None
    created_at: datetime


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, max_length=120)
    monitoring_enabled: bool | None = None


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class BillOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    filename: str
    content_type: str
    provider_name: str
    category: str
    account_number_masked: str | None
    period_start: datetime | None
    period_end: datetime | None
    total_amount: float
    currency: str
    status: str
    trace_id: str | None
    created_at: datetime
    signed_url: str | None = None
    extraction: BillExtraction | None = None


class FindingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    category: str
    severity: str
    title: str
    description: str
    recommended_action: str
    current_amount: float
    projected_amount: float
    monthly_savings: float
    annual_savings: float
    confidence: float
    line_item_ref: int | None
    plan_id: str | None
    evidence: dict | None


class ArtifactOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    kind: str
    tone: str
    channel: str
    body: str
    created_at: datetime


class AuditEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    stage: str
    status: str
    message: str
    duration_ms: int
    created_at: datetime


class LineItemAuditOut(BaseModel):
    index: int
    description: str
    quantity: float
    unit_price: float | None
    amount: float
    kind: str
    recurring: bool
    optional: bool
    benchmark_amount: float
    delta: float
    status: Literal["ok", "review", "savings"]
    note: str | None = None
    finding_ids: list[str] = Field(default_factory=list)


class AuditOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    bill_id: str
    status: str
    grade: str | None
    score: int | None
    summary: str
    monthly_savings: float
    annual_savings: float
    findings_count: int
    engine_version: str
    error: str | None
    trace_id: str | None
    created_at: datetime
    completed_at: datetime | None


class AuditDetailOut(AuditOut):
    bill: BillOut
    findings: list[FindingOut]
    artifacts: list[ArtifactOut]
    events: list[AuditEventOut]
    line_items: list[LineItemAuditOut]


class AuditCreatedOut(BaseModel):
    audit: AuditOut
    bill: BillOut
    poll_url: str


class AuditListOut(BaseModel):
    items: list[AuditOut]
    total: int


class NegotiationRequest(BaseModel):
    kind: ArtifactKind = "negotiation_script"
    tone: Tone = "firm"
    channel: Literal["email", "phone", "letter"] = "email"


class PlanOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    provider: str
    name: str
    category: str
    monthly_price: float
    promo_price: float | None
    promo_months: int
    contract_months: int
    features: list[str]
    region: str
    source_url: str
    effective_date: str


class PlanSearchItem(BaseModel):
    plan: PlanOut
    relevance: float
    monthly_savings: float | None = None


class PlanSearchOut(BaseModel):
    items: list[PlanSearchItem]
    query: str
    category: str | None


class MonitoringAlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    bill_id: str | None
    audit_id: str | None
    kind: str
    severity: str
    message: str
    monthly_savings: float
    read: bool
    created_at: datetime


class AlertUpdate(BaseModel):
    read: bool = True


class DashboardStats(BaseModel):
    total_audits: int
    completed_audits: int
    bills_audited: int
    total_monthly_savings: float
    total_annual_savings: float
    unread_alerts: int
    monitoring_enabled: bool
    free_audits_remaining: int
    tier: str


class DashboardOut(BaseModel):
    stats: DashboardStats
    recent_audits: list[AuditOut]
    alerts: list[MonitoringAlertOut]


class MonitoringToggle(BaseModel):
    enabled: bool


class MonitoringToggleOut(BaseModel):
    enabled: bool


class CheckoutRequest(BaseModel):
    interval: Literal["monthly", "annual"] = "monthly"


class CheckoutOut(BaseModel):
    checkout_url: str
    session_id: str
    mode: Literal["stripe", "mock"]


class SampleBillOut(BaseModel):
    id: str
    name: str
    description: str
    provider: str
    category: BillCategory


class DemoAuditRequest(BaseModel):
    sample_id: str = "northwind_wireless"


class HealthOut(BaseModel):
    status: str
    version: str
    database: str
    llm_provider: str
    ocr_provider: str
    worker_mode: str
    plans: int


class ErrorDetail(BaseModel):
    detail: str
    code: str | None = None
    upgrade_url: str | None = None


class BillingWebhookAck(BaseModel):
    received: bool
    event: str | None = None


class BillingStatusOut(BaseModel):
    tier: str
    monitoring_enabled: bool
    subscription_renews_at: datetime | None
    free_audits_remaining: int
    price_monthly: float = 9.0
    price_annual: float = 79.0
    stripe_configured: bool
    dev_upgrade_available: bool


class LineItemDiff(BaseModel):
    description: str
    current: float
    benchmark: float


class PageMeta(BaseModel):
    page: int
    page_size: int
    total: int


class PaginatedAudits(BaseModel):
    items: list[AuditOut]
    meta: PageMeta
