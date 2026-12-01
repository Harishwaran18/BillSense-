import { ArrowDownRight, CalendarRange, FileText, ShieldCheck } from "lucide-react";

import { GradeRing } from "@/components/grade-ring";
import { Badge } from "@/components/ui/badge";
import { money, periodLabel, shortDate } from "@/lib/format";
import type { AuditDetail } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/types";

export function SavingsHero({ audit }: { audit: AuditDetail }) {
  const { bill } = audit;
  return (
    <section className="overflow-hidden rounded-2xl border border-line-dark bg-pine text-cream">
      <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="dark" className="border-white/15 bg-white/10 text-mint">
              {CATEGORY_LABELS[bill.category] ?? bill.category}
            </Badge>
            <Badge tone="dark" className="border-white/15 bg-white/10 text-cream/80">
              {bill.provider_name}
            </Badge>
            {audit.status !== "completed" ? (
              <Badge tone="fair" dot>
                {audit.status === "queued" ? "Queued" : "Working"}
              </Badge>
            ) : null}
          </div>

          <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-mint/80">Recoverable spend</p>
          <div className="mt-1 flex flex-wrap items-end gap-x-5 gap-y-2">
            <span className="display text-6xl leading-none sm:text-7xl">{money(audit.monthly_savings, { cents: false })}</span>
            <span className="mb-1 text-sm text-cream/60">per month</span>
            <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-mint/15 px-2.5 py-1 text-[12px] font-semibold text-mint">
              <ArrowDownRight className="size-3.5" />
              {money(audit.annual_savings, { cents: false })} a year
            </span>
          </div>

          <p className="mt-5 max-w-xl text-[14px] leading-relaxed text-cream/75">{audit.summary}</p>

          <dl className="mt-7 grid gap-4 border-t border-white/10 pt-5 text-[12px] sm:grid-cols-3">
            <div>
              <dt className="flex items-center gap-1.5 text-cream/45"><FileText className="size-3.5" /> Bill total</dt>
              <dd className="num mt-1 text-base text-cream">{money(bill.total_amount)}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-cream/45"><CalendarRange className="size-3.5" /> Period</dt>
              <dd className="mt-1 text-base text-cream">{periodLabel(bill.period_start, bill.period_end)}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-cream/45"><ShieldCheck className="size-3.5" /> Account</dt>
              <dd className="num mt-1 text-base text-cream">{bill.account_number_masked ?? "On file"}</dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-white/10 bg-white/[0.04] p-6">
          <GradeRing grade={audit.grade} score={audit.score} size={132} />
          <div className="text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint/80">Bill health</p>
            <p className="mt-1 text-[12px] leading-relaxed text-cream/55">
              {audit.findings_count} finding{audit.findings_count === 1 ? "" : "s"} · graded {shortDate(audit.completed_at)}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
