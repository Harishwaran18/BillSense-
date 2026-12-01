import { cn } from "@/lib/cn";

export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "relative grid size-8 place-items-center rounded-[10px]",
          inverted ? "bg-mint" : "bg-ink",
        )}
        aria-hidden
      >
        <span className="flex items-end gap-[3px]">
          <span className={cn("h-2 w-[3px] rounded-full", inverted ? "bg-pine" : "bg-mint")} />
          <span className={cn("h-3.5 w-[3px] rounded-full", inverted ? "bg-pine" : "bg-mint")} />
          <span className={cn("h-1.5 w-[3px] rounded-full", inverted ? "bg-pine" : "bg-amber")} />
        </span>
      </span>
      <span className={cn("display text-[21px] font-semibold tracking-tight", inverted ? "text-cream" : "text-ink")}>
        BillSense
      </span>
    </span>
  );
}
