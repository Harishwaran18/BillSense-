"use client";

import { Lock, Radar, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useToast } from "@/components/toast";
import { api, toApiError } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";

export function MonitoringToggle() {
  const { user, refresh } = useAuth();
  const { push } = useToast();
  const [busy, setBusy] = useState(false);
  const enabled = Boolean(user?.monitoring_enabled);

  async function toggle() {
    if (!user) return;
    if (!enabled && user.tier !== "pro") {
      push({ title: "Monitoring is a Pro feature", description: "Upgrade to keep a watch on every bill.", tone: "info" });
      return;
    }
    setBusy(true);
    try {
      const { error, response } = await api.POST("/api/v1/monitoring/toggle", { body: { enabled: !enabled } });
      if (error) throw toApiError(error, response.status);
      await refresh();
      push({
        title: enabled ? "Monitoring paused" : "Monitoring is on",
        description: enabled ? "We will stop scanning your bills." : "We will re-check your bills and alert you to new savings.",
        tone: "success",
      });
    } catch (error) {
      push({ title: "Could not update monitoring", description: toApiError(error).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-paper px-4 py-3">
      <span className="grid size-8 place-items-center rounded-lg bg-mint/35 text-pine">
        <Radar className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold text-ink">Continuous monitoring</p>
        <p className="text-[11px] text-slate-ink">{enabled ? "On · daily re-checks" : "Off · upgrade to enable"}</p>
      </div>
      {user?.tier !== "pro" ? <Lock className="size-3.5 text-slate-ink" /> : null}
      <button
        onClick={toggle}
        disabled={busy}
        role="switch"
        aria-checked={enabled}
        aria-label="Toggle monitoring"
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full border transition-colors disabled:opacity-50",
          enabled ? "border-pine bg-pine" : "border-line bg-cream",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 grid size-4.5 place-items-center rounded-full bg-paper transition-transform",
            enabled ? "translate-x-[22px]" : "translate-x-0.5",
          )}
        >
          {busy ? <Loader2 className="size-3 animate-spin text-pine" /> : null}
        </span>
      </button>
      {user?.tier !== "pro" ? (
        <Link href="/pricing" className="text-[11px] font-semibold text-pine underline">
          Upgrade
        </Link>
      ) : null}
    </div>
  );
}
