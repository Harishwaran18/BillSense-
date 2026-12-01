import { cn } from "@/lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-lg", className)} />;
}

export function PageSkeleton() {
  return (
    <div className="page py-12">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="mt-5 h-12 w-2/3" />
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        <Skeleton className="h-36" />
        <Skeleton className="h-36" />
        <Skeleton className="h-36" />
      </div>
      <Skeleton className="mt-6 h-72" />
    </div>
  );
}
