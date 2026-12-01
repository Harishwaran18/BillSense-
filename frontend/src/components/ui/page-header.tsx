import { cn } from "@/lib/cn";

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-6 border-b border-line pb-8 md:flex-row md:items-end md:justify-between", className)}>
      <div className="max-w-2xl">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1 className="display mt-2 text-4xl leading-[1.05] text-ink md:text-5xl">{title}</h1>
        {description ? <p className="mt-3 text-[15px] leading-relaxed text-slate-ink">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
