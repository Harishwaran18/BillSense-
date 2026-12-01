import type { components } from "@/lib/api/schema";

export type User = components["schemas"]["UserOut"];
export type TokenResponse = components["schemas"]["TokenOut"];
export type Bill = components["schemas"]["BillOut"];
export type Audit = components["schemas"]["AuditOut"];
export type AuditDetail = components["schemas"]["AuditDetailOut"];
export type Finding = components["schemas"]["FindingOut"];
export type LineItem = components["schemas"]["LineItemAuditOut"];
export type Artifact = components["schemas"]["ArtifactOut"];
export type Plan = components["schemas"]["PlanOut"];
export type PlanSearchItem = components["schemas"]["PlanSearchItem"];
export type Dashboard = components["schemas"]["DashboardOut"];
export type MonitoringAlert = components["schemas"]["MonitoringAlertOut"];
export type SampleBill = components["schemas"]["SampleBillOut"];
export type BillingStatus = components["schemas"]["BillingStatusOut"];
export type AuditPage = components["schemas"]["PaginatedAudits"];

export const CATEGORY_LABELS: Record<string, string> = {
  telecom: "Telecom",
  utility: "Utility",
  insurance: "Insurance",
  subscription: "Subscription",
  other: "Other",
};

export const FINDING_LABELS: Record<string, string> = {
  billing_error: "Billing error",
  duplicate_charge: "Duplicate charge",
  avoidable_fee: "Avoidable fee",
  zombie_subscription: "Zombie subscription",
  better_rate: "Better rate",
  fee_anomaly: "Fee anomaly",
};

export type PlanSearchOut = components["schemas"]["PlanSearchOut"];
export type CheckoutOut = components["schemas"]["CheckoutOut"];
export type NegotiationRequest = components["schemas"]["NegotiationRequest"];
