import { ArrowRight, CheckCircle2, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { money } from "@/lib/format";
import type { LineItem } from "@/lib/types";

function statusBadge(status: LineItem["status"]) {
  if (status === "savings") return <Badge tone="good" dot>Recover</Badge>;
  if (status === "review") return <Badge tone="fair" dot>Review</Badge>;
  return <Badge tone="neutral">Looks right</Badge>;
}

export function LineItemTable({ items }: { items: LineItem[] }) {
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  const benchmarkTotal = items.reduce((sum, item) => sum + item.benchmark_amount, 0);
  const deltaTotal = total - benchmarkTotal;
  return (
    <div>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[680px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line text-[10px] uppercase tracking-[0.16em] text-slate-ink">
              <th className="pb-3 pr-4 font-semibold">Line item</th>
              <th className="pb-3 pr-4 text-right font-semibold">Billed</th>
              <th className="pb-3 pr-4 text-right font-semibold">Benchmark</th>
              <th className="pb-3 pr-4 text-right font-semibold">Delta</th>
              <th className="pb-3 text-right font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.index} className={cn("border-b border-line/70 last:border-0", item.status === "savings" && "bg-mint/10")}>
                <td className="py-3 pr-4">
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 text-slate-ink">
                      {item.status === "savings" ? <Search className="size-3.5" /> : <CheckCircle2 className="size-3.5" />}
                    </span>
                    <div>
                      <p className="text-[13px] font-medium text-ink">{item.description}</p>
                      <p className="mt-0.5 text-[11px] text-slate-ink">
                        {item.kind}
                        {item.optional ? " · optional" : ""}
                        {!item.recurring ? " · one-time" : ""}
                        {item.quantity !== 1 ? ` · qty ${item.quantity}` : ""}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="num py-3 pr-4 text-right text-[13px] text-ink">{money(item.amount)}</td>
                <td className="num py-3 pr-4 text-right text-[13px] text-slate-ink">{money(item.benchmark_amount)}</td>
                <td className={cn("num py-3 pr-4 text-right text-[13px] font-semibold", item.delta > 0.004 ? "text-coral" : "text-slate-ink")}>
                  {item.delta > 0.004 ? "−" : ""}{money(Math.abs(item.delta))}
                </td>
                <td className="py-3 text-right">{statusBadge(item.status)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-ink/20 text-[13px] font-semibold text-ink">
              <td className="py-3 pr-4">Total</td>
              <td className="num py-3 pr-4 text-right">{money(total)}</td>
              <td className="num py-3 pr-4 text-right">{money(benchmarkTotal)}</td>
              <td className="num py-3 pr-4 text-right text-coral">{money(deltaTotal)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="grid gap-2 md:hidden">
        {items.map((item) => (
          <div key={item.index} className={cn("rounded-xl border border-line p-3", item.status === "savings" && "border-mint-strong/40 bg-mint/10")}>
            <div className="flex items-start justify-between gap-3">
              <p className="text-[13px] font-medium text-ink">{item.description}</p>
              {statusBadge(item.status)}
            </div>
            <div className="mt-2 flex items-center gap-2 text-[12px] text-slate-ink">
              <span className="num">{money(item.amount)}</span>
              <ArrowRight className="size-3" />
              <span className="num">{money(item.benchmark_amount)}</span>
              {item.delta > 0.004 ? <span className="num ml-auto font-semibold text-coral">−{money(item.delta)}</span> : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
