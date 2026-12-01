import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { GradeRing } from "@/components/grade-ring";
import { Badge } from "@/components/ui/badge";
import { money, shortDate } from "@/lib/format";
import type { Audit } from "@/lib/types";

const statusTone: Record<string, "good" | "fair" | "bad" | "neutral"> = {
  completed: "good",
  queued: "fair",
  extracting: "fair",
  failed: "bad",
};

export function AuditRow({ audit, provider }: { audit: Audit; provider?: string }) {
  return (
    <Link
      href={`/audits/${audit.id}`}
      className="group flex items-center gap-4 border-b border-line px-4 py-3.5 transition-colors last:border-0 hover:bg-ink/[0.025]"
    >
      {audit.status === "completed" ? (
        <GradeRing grade={audit.grade} score={audit.score} size={54} />
      ) : (
        <span className="grid size-[54px] place-items-center rounded-full border border-dashed border-line text-[11px] text-slate-ink">
          {audit.status === "failed" ? "!" : "…"}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold text-ink">{provider ?? "Bill audit"}</p>
        <p className="mt-0.5 text-[11px] text-slate-ink">
          {shortDate(audit.created_at)} · {audit.findings_count} finding{audit.findings_count === 1 ? "" : "s"}
        </p>
      </div>
      <div className="hidden text-right sm:block">
        <p className="num text-[15px] font-semibold text-pine">{money(audit.monthly_savings, { cents: false })}</p>
        <p className="text-[10px] uppercase tracking-[0.12em] text-slate-ink">per month</p>
      </div>
      <Badge tone={statusTone[audit.status] ?? "neutral"} dot>{audit.status}</Badge>
      <ArrowRight className="size-4 text-slate-ink transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
