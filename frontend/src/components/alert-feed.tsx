"use client";

import { BellRing, Check, Inbox } from "lucide-react";
import { useState } from "react";

import { SeverityBadge } from "@/components/severity-badge";
import { api } from "@/lib/api/client";
import { shortDate, money } from "@/lib/format";
import type { MonitoringAlert } from "@/lib/types";

export function AlertFeed({ alerts }: { alerts: MonitoringAlert[] }) {
  const [read, setRead] = useState<string[]>(alerts.filter((alert) => alert.read).map((alert) => alert.id));

  async function markRead(id: string) {
    setRead((items) => [...items, id]);
    const { error } = await api.POST("/api/v1/monitoring/alerts/{alert_id}/read", {
      params: { path: { alert_id: id } },
      body: { read: true },
    });
    if (error) setRead((items) => items.filter((item) => item !== id));
  }

  if (!alerts.length) {
    return (
      <div className="grid place-items-center px-5 py-14 text-center">
        <span className="grid size-11 place-items-center rounded-full bg-cream text-slate-ink">
          <Inbox className="size-5" />
        </span>
        <p className="mt-3 text-[14px] font-semibold text-ink">No alerts yet</p>
        <p className="mt-1 max-w-xs text-[12px] leading-relaxed text-slate-ink">
          When monitoring finds a new opportunity, it lands here.
        </p>
      </div>
    );
  }

  return (
    <ul>
      {alerts.map((alert) => {
        const isRead = read.includes(alert.id) || alert.read;
        return (
          <li key={alert.id} className="flex items-start gap-3 border-b border-line px-4 py-3.5 last:border-0">
            <span className="mt-0.5 grid size-8 place-items-center rounded-lg bg-mint/30 text-pine">
              <BellRing className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium leading-snug text-ink">{alert.message}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-ink">
                <SeverityBadge severity={alert.severity} />
                <span className="num">{money(alert.monthly_savings, { cents: false })}/mo</span>
                <span>{shortDate(alert.created_at)}</span>
              </div>
            </div>
            {!isRead ? (
              <button
                onClick={() => markRead(alert.id)}
                className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-1 text-[10px] font-semibold text-slate-ink hover:border-ink/30 hover:text-ink"
              >
                <Check className="size-3" /> Mark read
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
