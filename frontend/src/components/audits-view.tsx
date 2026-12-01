"use client";

import { Filter, Plus, UploadCloud } from "lucide-react";
import { useMemo, useState } from "react";
import useSWR from "swr";

import { AuditRow } from "@/components/audit-row";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { api, toApiError, unwrap } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import type { AuditPage, Bill } from "@/lib/types";

const filters = ["all", "completed", "queued", "failed"] as const;

export function AuditsView() {
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const { data, error, isLoading } = useSWR<AuditPage>("audits-all", () =>
    unwrap<AuditPage>(api.GET("/api/v1/audits", { params: { query: { page_size: 100 } } })),
  { refreshInterval: 4000 });
  const { data: bills } = useSWR<Bill[]>("bills", () =>
    unwrap<Bill[]>(api.GET("/api/v1/bills", { params: { query: { limit: 100 } } })),
  );

  const providerByBill = useMemo(() => new Map((bills ?? []).map((bill) => [bill.id, bill.provider_name])), [bills]);
  const audits = useMemo(() => {
    const items = data?.items ?? [];
    return filter === "all" ? items : items.filter((audit) => audit.status === filter);
  }, [data, filter]);

  if (isLoading && !data) return <PageSkeleton />;

  return (
    <div className="page py-10">
      <PageHeader
        eyebrow="Audit archive"
        title="Every bill, every finding."
        description={error ? toApiError(error).message : `${data?.meta.total ?? 0} audits stored with line items, evidence, and documents.`}
        action={<ButtonLink href="/upload"><Plus className="size-4" /> New audit</ButtonLink>}
      />

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <span className="mr-1 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-ink">
          <Filter className="size-3.5" /> Filter
        </span>
        {filters.map((option) => (
          <button
            key={option}
            onClick={() => setFilter(option)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-[11px] font-semibold capitalize transition-colors",
              filter === option ? "border-ink bg-ink text-cream" : "border-line bg-paper text-slate-ink hover:border-ink/30",
            )}
          >
            {option}
          </button>
        ))}
      </div>

      <Card className="mt-4 overflow-hidden">
        {audits.length ? (
          audits.map((audit) => <AuditRow key={audit.id} audit={audit} provider={providerByBill.get(audit.bill_id)} />)
        ) : (
          <div className="grid place-items-center px-5 py-16 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-mint/35 text-pine"><UploadCloud className="size-5" /></span>
            <p className="mt-4 text-[14px] font-semibold text-ink">No audits in this view</p>
            <p className="mt-1 text-[12px] text-slate-ink">Upload a bill or run a sample statement.</p>
            <ButtonLink href="/upload" size="sm" className="mt-4">Start an audit</ButtonLink>
          </div>
        )}
      </Card>
    </div>
  );
}
