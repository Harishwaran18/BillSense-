import { Badge } from "@/components/ui/badge";

const severityTone = {
  critical: "bad",
  high: "bad",
  medium: "fair",
  low: "neutral",
  info: "info",
  opportunity: "good",
} as const;

export function SeverityBadge({ severity }: { severity: string }) {
  const tone = severityTone[severity as keyof typeof severityTone] ?? "neutral";
  return (
    <Badge tone={tone} dot>
      {severity.charAt(0).toUpperCase() + severity.slice(1)}
    </Badge>
  );
}
