import { cn } from "@/lib/cn";
import { gradeTone } from "@/lib/format";

export function GradeRing({
  grade,
  score,
  size = 116,
  className,
}: {
  grade: string | null | undefined;
  score?: number | null;
  size?: number;
  className?: string;
}) {
  const tone = gradeTone(grade);
  const color = tone === "good" ? "#1f9d75" : tone === "fair" ? "#c08a1e" : tone === "bad" ? "#cf5039" : "#8a948e";
  const progress = Math.max(0, Math.min(100, score ?? 0));
  const radius = (size - 12) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className={cn("relative shrink-0", className)} style={{ width: size, height: size }} aria-label={`Health grade ${grade ?? "pending"}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(11,31,26,0.09)" strokeWidth="6" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - (progress / 100) * circumference}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="display text-3xl font-semibold leading-none" style={{ color }}>
          {grade ?? "—"}
        </span>
        <span className="num mt-1 text-[10px] uppercase tracking-[0.16em] text-slate-ink">
          {score ?? 0}/100
        </span>
      </div>
    </div>
  );
}
