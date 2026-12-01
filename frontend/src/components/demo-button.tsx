"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { api, toApiError } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";

export function DemoButton({
  label = "Run a sample audit",
  variant = "accent",
  size = "lg",
  className,
}: {
  label?: string;
  variant?: "primary" | "accent" | "outline" | "inverse";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const { user, demo, refresh } = useAuth();
  const router = useRouter();
  const { push } = useToast();
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      if (!user) await demo();
      const { data, error, response } = await api.POST("/api/v1/bills/demo", {
        body: { sample_id: "northwind_wireless" },
      });
      if (error || !data) throw toApiError(error, response.status);
      await refresh();
      router.push(`/audits/${data.audit.id}`);
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 402) {
        push({ title: "Free audit used", description: "Upgrade to Pro for unlimited audits.", tone: "info" });
        router.push("/pricing");
      } else {
        push({ title: "Could not start the sample audit", description: apiError.message, tone: "error" });
        setBusy(false);
      }
    }
  }

  return (
    <Button variant={variant} size={size} className={className} onClick={run} disabled={busy}>
      {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
      {busy ? "Auditing…" : label}
    </Button>
  );
}
