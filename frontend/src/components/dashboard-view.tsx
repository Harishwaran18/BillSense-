"use client";

import {
  ArrowRight,
  BellRing,
  CalendarDays,
  CircleDollarSign,
  FileText,
  Plus,
  Radar,
  ReceiptText,
  TrendingDown,
  UploadCloud,
} from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import useSWR from "swr";

import { AlertFeed } from "@/components/alert-feed";
import { AuditRow } from "@/components/audit-row";
import { MonitoringToggle } from "@/components/monitoring-toggle";
import { useToast } from "@/components/toast";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton, Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/stat-card";
import { api, toApiError, unwrap } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";
import { money } from "@/lib/format";
import type { Audit, AuditPage, Bill, Dashboard } from "@/lib/types";

export function DashboardView() {
  const { user } = useAuth();
  const { push } = useToast();
  const { data, error, isLoading } = useSWR<Dashboard>("dashboard", () =>
    unwrap<Dashboard>(api.GET("/api/v1/dashboard")),
  );
  const { data: auditsPage } = useSWR("audits-recent", () =>
    unwrap<AuditPage>(api.GET("/api/v1/audits", { params: { query: { page_size: 10 } } })),
  );
  const { data: bills } = useSWR("bills", () =>
    unwrap<Bill[]>(api.GET("/api/v1/bills", { params: { query: { limit: 50 } } })),
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("upgraded") === "1") {
      push({ title: "Welcome to Pro", description: "Unlimited audits and monitoring are active.", tone: "success" });
      window.history.replaceState({}, "", "/dashboard");
    }
    if (params.get("checkout") === "success") {
      push({ title: "Checkout complete", description: "Pro features are being activated.", tone: "success" });
      window.history.replaceState({}, "", "/dashboard");
    }
  }, [push]);

  if (isLoading && !data) return <PageSkeleton />;
  if (error || !data) {
    return (
      <div className="page py-16">
        <Card className="mx-auto max-w-md p-8 text-center">
          <p className="text-[15px] font-semibold text-ink">Could not load your dashboard</p>
          <p className="mt-2 text-[13px] text-slate-ink">{toApiError(error).message}</p>
        </Card>
      </div>
    );
  }

  const providerByBill = new Map((bills ?? []).map((bill) => [bill.id, bill.provider_name]));
  const name = user?.full_name?.split(" ")[0] || "there";
  const recent = (data.recent_audits.length ? data.recent_audits : auditsPage?.items ?? []) as Audit[];

  return (
    <div className="page py-10">
      <PageHeader
        eyebrow="Control room"
        title={<>Hello, {name}.</>}
        description={
          data.stats.total_audits
            ? "Your billing leak, current audits, and the next best action."
            : "Start with one bill. The first audit is free and takes about five minutes."
        }
        action={
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/upload" variant="primary">
              <Plus className="size-4" /> Audit a bill
            </ButtonLink>
            <ButtonLink href="/alerts" variant="outline">
              <BellRing className="size-4" /> Alerts
            </ButtonLink>
          </div>
        }
      />

      {data.stats.free_audits_remaining === 0 && data.stats.tier !== "pro" ? (
        <div className="mt-6 flex flex-col justify-between gap-3 rounded-xl border border-amber/50 bg-amber/15 px-4 py-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-[13px] font-semibold text-ink">Your free audit is used</p>
            <p className="text-[12px] text-slate-ink">Upgrade for unlimited audits and continuous monitoring.</p>
          </div>
          <ButtonLink href="/pricing" variant="primary" size="sm">See Pro</ButtonLink>
        </div>
      ) : null}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          tone="dark"
          label="Recoverable / mo"
          value={money(data.stats.total_monthly_savings, { cents: false })}
          hint={`${money(data.stats.total_annual_savings, { cents: false })} annualized`}
          icon={CircleDollarSign}
        />
        <StatCard
          tone="mint"
          label="Bills audited"
          value={data.stats.bills_audited}
          hint={`${data.stats.completed_audits} completed audit${data.stats.completed_audits === 1 ? "" : "s"}`}
          icon={ReceiptText}
        />
        <StatCard
          label="Unread alerts"
          value={data.stats.unread_alerts}
          hint={data.stats.monitoring_enabled ? "Monitoring is on" : "Monitoring is off"}
          icon={BellRing}
        />
        <StatCard
          label="Plan"
          value={data.stats.tier === "pro" ? "Pro" : "Free"}
          hint={data.stats.tier === "pro" ? "Unlimited audits" : `${data.stats.free_audits_remaining} audit remaining`}
          icon={FileText}
        />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Recent audits"
              subtitle="Every audit keeps its findings, line-item diff, and generated documents."
              action={<Link href="/audits" className="inline-flex items-center gap-1 text-[12px] font-semibold text-pine hover:underline">View all <ArrowRight className="size-3" /></Link>}
            />
            {recent.length ? (
              <div>
                {recent.map((audit) => (
                  <AuditRow key={audit.id} audit={audit} provider={providerByBill.get(audit.bill_id)} />
                ))}
              </div>
            ) : (
              <div className="grid place-items-center px-5 py-12 text-center">
                <span className="grid size-12 place-items-center rounded-full bg-mint/35 text-pine">
                  <UploadCloud className="size-5" />
                </span>
                <p className="mt-4 text-[14px] font-semibold text-ink">No audits yet</p>
                <p className="mt-1 max-w-xs text-[12px] leading-relaxed text-slate-ink">
                  Upload a PDF or run one of the sample statements to see a full audit.
                </p>
                <ButtonLink href="/upload" size="sm" className="mt-4">Start an audit</ButtonLink>
              </div>
            )}
          </Card>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { icon: UploadCloud, title: "Upload", copy: "PDF or TXT, encrypted and signed.", href: "/upload" },
              { icon: Radar, title: "Monitor", copy: "Daily re-checks on Pro.", href: "/alerts" },
              { icon: TrendingDown, title: "Benchmark", copy: "Published plans, same service.", href: "/plans" },
            ].map((item) => (
              <Link key={item.title} href={item.href} className="card group p-4 transition-colors hover:border-ink/30">
                <item.icon className="size-4 text-pine" />
                <p className="mt-3 flex items-center gap-1 text-[13px] font-semibold text-ink">
                  {item.title} <ArrowRight className="size-3 opacity-0 transition-opacity group-hover:opacity-100" />
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-ink">{item.copy}</p>
              </Link>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Monitoring" subtitle="Keep the leak closed after the first audit." />
            <div className="p-4">
              <MonitoringToggle />
              <div className="mt-4 space-y-2 text-[12px] text-slate-ink">
                <p className="flex items-center gap-2"><CalendarDays className="size-3.5 text-pine" /> Daily job re-checks completed audits</p>
                <p className="flex items-center gap-2"><BellRing className="size-3.5 text-pine" /> New savings land in the alert feed</p>
                <p className="flex items-center gap-2"><Radar className="size-3.5 text-pine" /> Manual scan available on demand</p>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Latest alerts"
              action={<Link href="/alerts" className="text-[12px] font-semibold text-pine hover:underline">Open</Link>}
            />
            <AlertFeed alerts={data.alerts.slice(0, 4)} />
          </Card>

          {data.stats.tier !== "pro" ? (
            <div className="rounded-2xl border border-line-dark bg-pine p-5 text-cream">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint">Pro</p>
              <p className="display mt-2 text-2xl leading-tight">Unlimited audits, continuous monitoring.</p>
              <p className="mt-2 text-[12px] leading-relaxed text-cream/60">
                $9/month or $79/year. Cancel in one click.
              </p>
              <ButtonLink href="/pricing" variant="accent" size="sm" className="mt-4 w-full">Upgrade</ButtonLink>
            </div>
          ) : null}
        </div>
      </div>

      {isLoading ? <Skeleton className="mt-6 h-10" /> : null}
    </div>
  );
}
