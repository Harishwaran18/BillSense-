export function money(value: number | null | undefined, options: { cents?: boolean } = {}): string {
  const amount = Number.isFinite(value ?? NaN) ? (value as number) : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: options.cents === false ? 0 : 2,
    maximumFractionDigits: options.cents === false ? 0 : 2,
  }).format(amount);
}

export function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function shortDate(value: string | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

export function periodLabel(start: string | null, end: string | null): string {
  if (!start || !end) return "Period not detected";
  const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
  return `${fmt.format(new Date(start))} – ${fmt.format(new Date(end))}`;
}

export function titleCase(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export function gradeTone(grade: string | null | undefined): "good" | "fair" | "bad" | "neutral" {
  if (!grade) return "neutral";
  if (grade === "A" || grade === "B") return "good";
  if (grade === "C") return "fair";
  return "bad";
}
