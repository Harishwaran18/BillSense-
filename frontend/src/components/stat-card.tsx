import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "light",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon: LucideIcon;
  tone?: "light" | "dark" | "mint";
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-5",
        tone === "dark" && "border-line-dark bg-pine text-cream",
        tone === "mint" && "border-mint-strong/30 bg-mint/35 text-ink",
        tone === "light" && "border-line bg-paper text-ink",
      )}
    >
      <div className="flex items-center justify-between">
        <p className={cn("text-[11px] font-semibold uppercase tracking-[0.16em]", tone === "dark" ? "text-mint/80" : "text-slate-ink")}>{label}</p>
        <Icon className={cn("size-4", tone === "dark" ? "text-mint" : "text-pine/60")} />
      </div>
      <p className="num mt-3 text-3xl font-semibold leading-none">{value}</p>
      {hint ? <p className={cn("mt-2 text-[12px]", tone === "dark" ? "text-cream/55" : "text-slate-ink")}>{hint}</p> : null}
    </div>
  );
}
