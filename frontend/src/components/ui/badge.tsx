import { cn } from "@/lib/cn";

const tones = {
  good: "bg-mint/60 text-pine border-mint-strong/40",
  fair: "bg-amber/20 text-[#7a5510] border-amber/50",
  bad: "bg-coral/12 text-[#a63a25] border-coral/35",
  info: "bg-pine/[0.08] text-pine border-pine/20",
  neutral: "bg-ink/[0.04] text-slate-ink border-line",
  dark: "bg-pine text-mint border-pine-soft",
} as const;

export function Badge({
  children,
  tone = "neutral",
  className,
  dot = false,
}: {
  children: React.ReactNode;
  tone?: keyof typeof tones;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide",
        tones[tone],
        className,
      )}
    >
      {dot ? <span className="size-1.5 rounded-full bg-current opacity-70" /> : null}
      {children}
    </span>
  );
}
