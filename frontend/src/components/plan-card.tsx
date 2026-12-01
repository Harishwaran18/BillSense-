import { ArrowUpRight, Check } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { money } from "@/lib/format";
import type { Plan } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/types";

export function PlanCard({ plan, savings, className }: { plan: Plan; savings?: number | null; className?: string }) {
  return (
    <article className={cn("card flex flex-col p-5 transition-shadow hover:shadow-[0_18px_50px_-32px_rgba(11,31,26,0.45)]", className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-ink">{plan.provider}</p>
          <h3 className="display mt-1 text-xl leading-tight text-ink">{plan.name}</h3>
        </div>
        <Badge tone="info">{CATEGORY_LABELS[plan.category] ?? plan.category}</Badge>
      </div>

      <div className="mt-4 flex items-end gap-2">
        <span className="num text-3xl font-semibold text-ink">{money(plan.monthly_price, { cents: false })}</span>
        <span className="mb-1 text-[12px] text-slate-ink">/month</span>
        {savings && savings > 0 ? (
          <span className="mb-1 ml-auto rounded-full bg-mint/60 px-2 py-1 text-[11px] font-semibold text-pine">
            Save {money(savings, { cents: false })}
          </span>
        ) : null}
      </div>
      {plan.promo_price && plan.promo_months ? (
        <p className="mt-1 text-[11px] text-slate-ink">
          {money(plan.promo_price)} for {plan.promo_months} month{plan.promo_months === 1 ? "" : "s"}, then {money(plan.monthly_price)}
        </p>
      ) : null}

      <ul className="mt-4 flex-1 space-y-2">
        {plan.features.slice(0, 5).map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-[12px] leading-relaxed text-slate-ink">
            <Check className="mt-0.5 size-3.5 shrink-0 text-mint-strong" />
            {feature}
          </li>
        ))}
      </ul>

      <div className="mt-5 flex items-center justify-between border-t border-line pt-3 text-[11px] text-slate-ink">
        <span>{plan.contract_months ? `${plan.contract_months}-month contract` : "No contract"}</span>
        <a href={plan.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-pine hover:underline">
          Source <ArrowUpRight className="size-3" />
        </a>
      </div>
    </article>
  );
}
