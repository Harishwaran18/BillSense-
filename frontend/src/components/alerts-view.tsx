"use client";

import { Loader2, Lock, Radar, RefreshCw } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";

import { AlertFeed } from "@/components/alert-feed";
import { MonitoringToggle } from "@/components/monitoring-toggle";
import { useToast } from "@/components/toast";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { api, toApiError, unwrap } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";
import type { MonitoringAlert } from "@/lib/types";

export function AlertsView() {
  const { user } = useAuth();
  const { push } = useToast();
  const [scanning, setScanning] = useState(false);
  const { data, error, isLoading, mutate } = useSWR<MonitoringAlert[]>("alerts", () =>
    unwrap<MonitoringAlert[]>(api.GET("/api/v1/monitoring/alerts")),
  { refreshInterval: 15000 });
  const isPro = user?.tier === "pro";

  async function scan() {
    setScanning(true);
    try {
      await unwrap(api.POST("/api/v1/monitoring/scan"));
      await mutate();
      push({ title: "Scan complete", description: "The alert feed is up to date.", tone: "success" });
    } catch (caught) {
      push({ title: "Scan failed", description: toApiError(caught).message, tone: "error" });
    } finally {
      setScanning(false);
    }
  }

  if (isLoading && !data) return <PageSkeleton />;

  return (
    <div className="page py-10">
      <PageHeader
        eyebrow="Monitoring"
        title="The leak doesn't announce itself."
        description="Pro re-checks completed audits, catches drift, and puts new savings in one feed. No dashboards to remember."
        action={
          isPro ? (
            <Button variant="outline" onClick={scan} disabled={scanning}>
              {scanning ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Scan now
            </Button>
          ) : <Badge tone="fair" dot>Pro feature</Badge>
        }
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader
            title="Alert feed"
            subtitle={error ? toApiError(error).message : `${(data ?? []).length} alert${(data ?? []).length === 1 ? "" : "s"} · newest first`}
            action={<Badge tone={isPro ? "good" : "neutral"}>{isPro ? "Monitoring available" : "Read only"}</Badge>}
          />
          <AlertFeed alerts={data ?? []} />
        </Card>

        <div className="space-y-4">
          <Card className="p-4">
            <MonitoringToggle />
            <div className="mt-4 space-y-2 text-[12px] leading-relaxed text-slate-ink">
              <p className="flex items-center gap-2"><Radar className="size-3.5 text-pine" /> Daily scheduled scan at 06:00 UTC</p>
              <p className="flex items-center gap-2"><Radar className="size-3.5 text-pine" /> Manual scan from this page</p>
              <p className="flex items-center gap-2"><Radar className="size-3.5 text-pine" /> Alerts store the related audit link</p>
            </div>
          </Card>

          {!isPro ? (
            <div className="rounded-2xl border border-line-dark bg-pine p-5 text-cream">
              <Lock className="size-4 text-mint" />
              <p className="display mt-3 text-2xl leading-tight">Monitoring is the difference between a one-off and a habit.</p>
              <p className="mt-2 text-[12px] leading-relaxed text-cream/60">Upgrade to keep the watch on, run manual scans, and see new opportunities as they appear.</p>
              <ButtonLink href="/pricing" variant="accent" size="sm" className="mt-4 w-full">Upgrade to Pro</ButtonLink>
            </div>
          ) : (
            <Card className="p-4">
              <p className="text-[12px] font-semibold text-ink">What monitoring checks</p>
              <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-slate-ink">
                <li>· Completed audits with at least $5/month in opportunities</li>
                <li>· Duplicate alerts are suppressed by audit ID</li>
                <li>· New findings are labeled with severity and savings</li>
                <li>· Scans are traceable to the originating audit</li>
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
