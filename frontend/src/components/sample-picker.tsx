"use client";

import { ArrowUpRight, FileStack, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";

import { useToast } from "@/components/toast";
import { Badge } from "@/components/ui/badge";
import { api, toApiError, unwrap } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import type { SampleBill } from "@/lib/types";

export function SamplePicker({ compact = false }: { compact?: boolean }) {
  const { data } = useSWR<SampleBill[]>("samples", () =>
    unwrap<SampleBill[]>(api.GET("/api/v1/bills/samples")),
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const router = useRouter();
  const { refresh } = useAuth();
  const { push } = useToast();

  async function run(sampleId: string) {
    setBusyId(sampleId);
    try {
      const { data, error, response } = await api.POST("/api/v1/bills/demo", {
        body: { sample_id: sampleId },
      });
      if (error || !data) throw toApiError(error, response.status);
      await refresh();
      router.push(`/audits/${data.audit.id}`);
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 402) {
        push({ title: "Free audit used", description: "Upgrade to Pro to audit more bills.", tone: "info" });
        router.push("/pricing");
      } else {
        push({ title: "Could not run the sample", description: apiError.message, tone: "error" });
      }
      setBusyId(null);
    }
  }

  return (
    <div className={cn("grid gap-2.5", compact ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-4")}>
      {(data ?? []).map((sample) => (
        <button
          key={sample.id}
          onClick={() => run(sample.id)}
          disabled={busyId !== null}
          className="group card p-4 text-left transition-all hover:border-ink/30 hover:shadow-[0_14px_40px_-28px_rgba(11,31,26,0.45)] disabled:opacity-60"
        >
          <div className="flex items-center justify-between">
            <span className="grid size-8 place-items-center rounded-lg bg-cream text-pine">
              {busyId === sample.id ? <Loader2 className="size-4 animate-spin" /> : <FileStack className="size-4" />}
            </span>
            <ArrowUpRight className="size-4 text-slate-ink transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </div>
          <Badge tone="info" className="mt-3">{sample.category}</Badge>
          <p className="mt-2 text-[13px] font-semibold leading-snug text-ink">{sample.name}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-ink">{sample.description}</p>
        </button>
      ))}
    </div>
  );
}
