"use client";

import {
  ArrowLeft,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  Share2,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";

import { DocumentStudio } from "@/components/document-studio";
import { DownloadReport } from "@/components/download-report";
import { FindingCard } from "@/components/finding-card";
import { LineItemTable } from "@/components/line-item-table";
import { SavingsHero } from "@/components/savings-hero";
import { useToast } from "@/components/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PageSkeleton } from "@/components/ui/skeleton";
import { api, toApiError, unwrap } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { money, shortDate, titleCase } from "@/lib/format";
import type { AuditDetail } from "@/lib/types";

export function AuditDetailView() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const { push } = useToast();
  const [retrying, setRetrying] = useState(false);

  const { data, error, isLoading, mutate } = useSWR<AuditDetail>(
    id ? `audit:${id}` : null,
    () => unwrap<AuditDetail>(api.GET("/api/v1/audits/{audit_id}", { params: { path: { audit_id: id } } })),
    { refreshInterval: (latest) => (latest && ["queued", "extracting"].includes(latest.status) ? 1500 : 0) },
  );

  async function retry() {
    setRetrying(true);
    try {
      await unwrap(api.POST("/api/v1/audits/{audit_id}/reaudit", { params: { path: { audit_id: id } } }));
      push({ title: "Audit re-queued", description: "We are re-reading the statement.", tone: "info" });
      await mutate();
    } catch (caught) {
      push({ title: "Could not retry", description: toApiError(caught).message, tone: "error" });
    } finally {
      setRetrying(false);
    }
  }

  async function share() {
    await navigator.clipboard.writeText(window.location.href);
    push({ title: "Link copied", description: "Anyone with access to this account can open it.", tone: "success" });
  }

  if (isLoading && !data) return <PageSkeleton />;
  if (error || !data) {
    return (
      <div className="page py-16">
        <Card className="mx-auto max-w-md p-8 text-center">
          <TriangleAlert className="mx-auto size-6 text-coral" />
          <p className="mt-3 text-[15px] font-semibold text-ink">Audit unavailable</p>
          <p className="mt-1 text-[13px] text-slate-ink">{toApiError(error).message}</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => router.push("/dashboard")}>Back to dashboard</Button>
        </Card>
      </div>
    );
  }

  if (data.status === "failed") {
    return (
      <div className="page py-10">
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-ink hover:text-ink">
          <ArrowLeft className="size-3.5" /> Dashboard
        </Link>
        <Card className="mx-auto mt-8 max-w-2xl p-8">
          <TriangleAlert className="size-6 text-coral" />
          <h1 className="display mt-3 text-3xl text-ink">This audit could not read the bill.</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-ink">
            {data.error ?? "The document had no readable text. Try a text-based PDF."}
          </p>
          <div className="mt-5 flex gap-2">
            <Button onClick={retry} disabled={retrying}>
              {retrying ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Retry audit
            </Button>
            <ButtonLinkFallback />
          </div>
        </Card>
      </div>
    );
  }

  const isProcessing = data.status === "queued" || data.status === "extracting";
  const betterRate = data.findings.find((finding) => finding.category === "better_rate");
  const alternatives = (betterRate?.evidence?.alternatives as Array<Record<string, unknown>> | undefined) ?? [];

  return (
    <div className="page py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-ink hover:text-ink">
          <ArrowLeft className="size-3.5" /> Dashboard
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={share}><Share2 className="size-3.5" /> Copy link</Button>
          {data.bill.signed_url ? (
            <a href={data.bill.signed_url} target="_blank" rel="noopener noreferrer">
              <Button variant="ghost" size="sm"><FileText className="size-3.5" /> Original bill <ExternalLink className="size-3" /></Button>
            </a>
          ) : null}
          <DownloadReport auditId={data.id} />
          <Button variant="outline" size="sm" onClick={retry} disabled={retrying || isProcessing}>
            {retrying ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />} Re-run
          </Button>
        </div>
      </div>

      {isProcessing ? (
        <Card className="mt-5 flex items-center gap-4 p-5">
          <span className="grid size-10 place-items-center rounded-full bg-mint/35 text-pine"><Loader2 className="size-5 animate-spin" /></span>
          <div className="flex-1">
            <p className="text-[14px] font-semibold text-ink">Auditing the statement…</p>
            <p className="mt-0.5 text-[12px] text-slate-ink">OCR → structured extraction → rules → plan benchmark. This page refreshes itself.</p>
          </div>
          <Badge tone="fair" dot>{data.status}</Badge>
        </Card>
      ) : null}

      <div className="mt-5"><SavingsHero audit={data} /></div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <section>
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="eyebrow">Findings</p>
                <h2 className="display mt-1 text-3xl text-ink">Where the money went</h2>
              </div>
              <p className="text-[12px] text-slate-ink">{data.findings_count} issues · {money(data.monthly_savings)}/mo</p>
            </div>
            <div className="mt-4 space-y-3">
              {data.findings.length ? (
                data.findings.map((finding, index) => <FindingCard key={finding.id} finding={finding} index={index} />)
              ) : (
                <Card className="p-6 text-center">
                  <CheckCircle2 className="mx-auto size-5 text-mint-strong" />
                  <p className="mt-2 text-[14px] font-semibold text-ink">No material issues found</p>
                  <p className="mt-1 text-[12px] text-slate-ink">This statement looks clean against our rules and catalog.</p>
                </Card>
              )}
            </div>
          </section>

          <Card className="overflow-hidden">
            <CardHeader
              title="Line-item diff"
              subtitle="Billed amount versus the benchmark implied by findings and comparable plans."
              action={<Badge tone="good">{money(data.monthly_savings, { cents: false })} recoverable</Badge>}
            />
            <div className="p-4">
              {data.line_items.length ? <LineItemTable items={data.line_items} /> : <p className="py-6 text-center text-[12px] text-slate-ink">No line items parsed.</p>}
            </div>
          </Card>

          {alternatives.length ? (
            <section>
              <p className="eyebrow">Published alternatives</p>
              <h2 className="display mt-1 text-3xl text-ink">Comparable, not cheaper-for-the-sake-of-it.</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {alternatives.slice(0, 3).map((alternative) => (
                  <div key={String(alternative.plan_id)} className="card p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-ink">{String(alternative.provider)}</p>
                    <p className="mt-1 text-[14px] font-semibold text-ink">{String(alternative.name)}</p>
                    <p className="num mt-2 text-2xl font-semibold text-pine">
                      {money(Number(alternative.monthly_price), { cents: false })}<span className="text-[11px] text-slate-ink">/mo</span>
                    </p>
                    <p className="mt-1 text-[11px] text-slate-ink">Save {money(Number(alternative.monthly_savings))}/mo</p>
                    <ul className="mt-2 space-y-1">
                      {(alternative.features as string[] | undefined)?.slice(0, 2).map((feature) => (
                        <li key={feature} className="text-[11px] leading-relaxed text-slate-ink">· {feature}</li>
                      ))}
                    </ul>
                    {alternative.source_url ? (
                      <a href={String(alternative.source_url)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-pine hover:underline">
                        Source <ExternalLink className="size-3" />
                      </a>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {!isProcessing ? <DocumentStudio auditId={data.id} initialArtifacts={data.artifacts} /> : null}
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader title="Audit trail" subtitle="Every stage is timed and traceable." />
            <div className="p-4">
              <ol className="relative space-y-3 border-l border-line pl-4">
                {data.events.map((event) => (
                  <li key={event.id} className="relative">
                    <span className={cn("absolute -left-[21px] top-1 size-2.5 rounded-full border-2 border-paper", event.status === "failed" ? "bg-coral" : "bg-mint-strong")} />
                    <p className="text-[12px] font-semibold text-ink">{titleCase(event.stage)}</p>
                    <p className="text-[11px] leading-relaxed text-slate-ink">{event.message}</p>
                    <p className="num mt-0.5 text-[10px] text-slate-ink/70">{event.duration_ms} ms</p>
                  </li>
                ))}
              </ol>
              {!data.events.length ? <p className="text-[12px] text-slate-ink">Waiting for the worker…</p> : null}
              <div className="mt-4 space-y-2 border-t border-line pt-3 text-[11px] text-slate-ink">
                <p className="flex items-center justify-between gap-2"><span>Trace</span><span className="num truncate text-ink">{data.trace_id?.slice(0, 12) ?? "—"}…</span></p>
                <p className="flex items-center justify-between gap-2"><span>Engine</span><span className="num text-ink">{data.engine_version}</span></p>
                <p className="flex items-center justify-between gap-2"><span>Completed</span><span className="text-ink">{shortDate(data.completed_at)}</span></p>
                <p className="flex items-center justify-between gap-2"><span>Bill</span><span className="num text-ink">{data.bill.account_number_masked ?? "—"}</span></p>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="What to do next" />
            <ol className="space-y-3 p-4">
              {[
                { icon: CircleDollarSign, title: "Open the negotiation script", copy: "Check the amounts, add your name, and send it." },
                { icon: Clock3, title: "Call within 10 days", copy: "Reference the exact line items and the target monthly number." },
                { icon: RefreshCw, title: "Re-audit after the next bill", copy: "Confirm the credits posted and monitoring catches drift." },
              ].map((step) => (
                <li key={step.title} className="flex gap-3">
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-cream text-pine"><step.icon className="size-3.5" /></span>
                  <div>
                    <p className="text-[12px] font-semibold text-ink">{step.title}</p>
                    <p className="text-[11px] leading-relaxed text-slate-ink">{step.copy}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <div className="rounded-2xl border border-line bg-paper p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-ink">Provider</p>
            <p className="mt-1 text-[14px] font-semibold text-ink">{data.bill.provider_name}</p>
            <p className="mt-0.5 text-[11px] text-slate-ink">{data.bill.filename}</p>
            <a href={data.bill.signed_url ?? "#"} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-pine hover:underline">
              Signed download <ExternalLink className="size-3" />
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ButtonLinkFallback() {
  return (
    <Link href="/upload">
      <Button variant="outline">Upload another</Button>
    </Link>
  );
}
