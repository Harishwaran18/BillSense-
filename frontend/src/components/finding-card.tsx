"use client";

import {
  AlertTriangle,
  BadgeDollarSign,
  Copy,
  ReceiptText,
  ScanSearch,
  TicketPercent,
  Trash2,
} from "lucide-react";
import { useState } from "react";

import { SeverityBadge } from "@/components/severity-badge";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { money, titleCase } from "@/lib/format";
import type { Finding } from "@/lib/types";
import { FINDING_LABELS } from "@/lib/types";

const icons = {
  billing_error: AlertTriangle,
  duplicate_charge: Copy,
  avoidable_fee: TicketPercent,
  zombie_subscription: Trash2,
  better_rate: BadgeDollarSign,
  fee_anomaly: ScanSearch,
} as const;

export function FindingCard({ finding, index }: { finding: Finding; index: number }) {
  const [open, setOpen] = useState(index === 0);
  const Icon = icons[finding.category as keyof typeof icons] ?? ReceiptText;
  const alternatives = (finding.evidence?.alternatives as Array<Record<string, unknown>> | undefined) ?? [];

  return (
    <article
      className={cn(
        "card overflow-hidden transition-colors",
        open ? "border-ink/25" : "hover:border-ink/20",
      )}
    >
      <button className="flex w-full items-start gap-4 p-5 text-left" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-ink/[0.05] text-pine">
          <Icon className="size-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone="info">{FINDING_LABELS[finding.category] ?? titleCase(finding.category)}</Badge>
            <SeverityBadge severity={finding.severity} />
            {finding.confidence >= 0.9 ? <Badge tone="good">High confidence</Badge> : null}
          </span>
          <span className="mt-2 block text-[15px] font-semibold leading-snug tracking-tight text-ink">{finding.title}</span>
          <span className="mt-1 block text-[13px] leading-relaxed text-slate-ink">{finding.description}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="num block text-lg font-semibold text-pine">{money(finding.monthly_savings)}</span>
          <span className="block text-[10px] uppercase tracking-[0.14em] text-slate-ink">per month</span>
        </span>
      </button>

      {open ? (
        <div className="border-t border-line bg-cream/45 px-5 py-4">
          <div className="grid gap-4 sm:grid-cols-[1.5fr_1fr]">
            <div>
              <p className="eyebrow">What to do</p>
              <p className="mt-2 text-[13px] leading-relaxed text-ink">{finding.recommended_action}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
              <div className="rounded-lg border border-line bg-paper px-3 py-2">
                <p className="text-[10px] uppercase tracking-[0.14em] text-slate-ink">Billed</p>
                <p className="num mt-1 text-sm text-ink">{money(finding.current_amount)}</p>
              </div>
              <div className="rounded-lg border border-line bg-paper px-3 py-2">
                <p className="text-[10px] uppercase tracking-[0.14em] text-slate-ink">Benchmark</p>
                <p className="num mt-1 text-sm text-ink">{money(finding.projected_amount)}</p>
              </div>
            </div>
          </div>

          {alternatives.length ? (
            <div className="mt-4 border-t border-line pt-4">
              <p className="eyebrow">Comparable published offers</p>
              <ul className="mt-2 grid gap-2 sm:grid-cols-3">
                {alternatives.slice(0, 3).map((alternative) => (
                  <li key={String(alternative.plan_id)} className="rounded-lg border border-line bg-paper p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-ink">
                      {String(alternative.provider)}
                    </p>
                    <p className="mt-0.5 text-[13px] font-semibold text-ink">{String(alternative.name)}</p>
                    <p className="num mt-1 text-sm text-pine">
                      {money(Number(alternative.monthly_price))}
                      <span className="text-[11px] text-slate-ink">/mo</span>
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-4 text-[11px] text-slate-ink">
            <span>Confidence {(finding.confidence * 100).toFixed(0)}%</span>
            {finding.plan_id ? <span className="num">Plan ref {finding.plan_id}</span> : null}
          </div>
        </div>
      ) : null}
    </article>
  );
}
