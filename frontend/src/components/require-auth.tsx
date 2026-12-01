"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { PageSkeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, user, router, pathname]);

  if (loading) return <PageSkeleton />;
  if (!user) return null;
  return <>{children}</>;
}
