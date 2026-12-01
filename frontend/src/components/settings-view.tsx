"use client";

import { CreditCard, Loader2, LogOut, Save, ShieldCheck, Trash2, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";

import { MonitoringToggle } from "@/components/monitoring-toggle";
import { useToast } from "@/components/toast";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { api, toApiError, unwrap } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";
import { shortDate } from "@/lib/format";
import type { Bill } from "@/lib/types";

export function SettingsView() {
  const { user, refresh, logout } = useAuth();
  const { push } = useToast();
  const [savingProfile, setSavingProfile] = useState(false);
  const [deletingData, setDeletingData] = useState(false);
  const { data: bills, mutate: mutateBills } = useSWR<Bill[]>("bills", () =>
    unwrap<Bill[]>(api.GET("/api/v1/bills")),
  );

  if (!user) return null;
  const isPro = user.tier === "pro";

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fullName = String(form.get("full_name") ?? "").trim();
    if (!fullName) {
      push({ title: "Name is required", description: "Add a name to personalize your reports.", tone: "error" });
      return;
    }
    setSavingProfile(true);
    try {
      const { error, response } = await api.PATCH("/api/v1/auth/me", { body: { full_name: fullName } });
      if (error) throw toApiError(error, response.status);
      await refresh();
      push({ title: "Profile updated", description: "Your display name is saved.", tone: "success" });
    } catch (caught) {
      push({ title: "Could not save profile", description: toApiError(caught).message, tone: "error" });
    } finally {
      setSavingProfile(false);
    }
  }

  async function deleteBillData() {
    if (!bills?.length) return;
    const confirmed = window.confirm(
      `Delete ${bills.length} bill${bills.length === 1 ? "" : "s"} and every related audit, finding, and document? This cannot be undone.`,
    );
    if (!confirmed) return;
    setDeletingData(true);
    try {
      for (const bill of bills) {
        await unwrap(api.DELETE("/api/v1/bills/{bill_id}", { params: { path: { bill_id: bill.id } } }));
      }
      await mutateBills([], { revalidate: false });
      await refresh();
      push({ title: "Bill data deleted", description: "Uploads and reports were removed from your account.", tone: "info" });
    } catch (caught) {
      push({ title: "Could not delete everything", description: toApiError(caught).message, tone: "error" });
      await mutateBills();
    } finally {
      setDeletingData(false);
    }
  }

  return (
    <div className="page py-10">
      <PageHeader
        eyebrow="Account"
        title="Settings"
        description="Your identity, plan, monitoring, and the data BillSense holds."
        action={<Badge tone={isPro ? "good" : "neutral"} dot>{isPro ? "Pro" : "Free plan"}</Badge>}
      />

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile" subtitle="Used on reports and negotiation documents." action={<UserRound className="size-4 text-slate-ink" />} />
          <form className="space-y-4 p-5" onSubmit={saveProfile}>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-ink">Full name</span>
              <input
                key={user.id}
                name="full_name"
                defaultValue={user.full_name}
                maxLength={120}
                className="w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-[13px] text-ink outline-none focus:border-pine"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-ink">Email</span>
              <input
                value={user.email}
                readOnly
                className="w-full rounded-lg border border-line bg-cream px-3 py-2.5 text-[13px] text-slate-ink"
              />
            </label>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-slate-ink">
                Member since {shortDate(user.created_at)}
              </p>
              <Button size="sm" type="submit" disabled={savingProfile}>
                {savingProfile ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
                Save
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader title="Plan" subtitle="Free includes one full audit. Pro adds unlimited audits and monitoring." action={<CreditCard className="size-4 text-slate-ink" />} />
          <div className="space-y-4 p-5">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-ink">Current plan</p>
                <p className="display mt-1 text-3xl text-ink">{isPro ? "Pro" : "Free"}</p>
              </div>
              <div className="text-right text-[12px] text-slate-ink">
                {isPro ? (
                  <p>Renews {user.subscription_renews_at ? shortDate(user.subscription_renews_at) : "monthly"}</p>
                ) : (
                  <p>{user.free_audits_remaining} audit{user.free_audits_remaining === 1 ? "" : "s"} remaining</p>
                )}
              </div>
            </div>
            <div className="rounded-lg border border-line bg-cream/60 px-3 py-2.5 text-[12px] text-slate-ink">
              {isPro
                ? "Unlimited audits, daily re-checks, and alert feed access are active."
                : "You keep every report you generate. Upgrade when you want the watch to continue."}
            </div>
            <ButtonLink href="/pricing" variant={isPro ? "outline" : "primary"} size="sm" className="w-full">
              {isPro ? "Manage subscription" : "Compare Pro plans"}
            </ButtonLink>
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Monitoring" subtitle="Daily re-checks of completed audits, Pro only." action={<ShieldCheck className="size-4 text-slate-ink" />} />
          <div className="p-5">
            <MonitoringToggle />
            <p className="mt-4 text-[12px] leading-relaxed text-slate-ink">
              When a re-check finds at least $5/month in new opportunities, it lands in your alert feed. Duplicate alerts for the same audit are suppressed.
            </p>
          </div>
        </Card>

        <Card>
          <CardHeader title="Your data" subtitle="Uploads are encrypted at rest and downloadable only through signed links." action={<Trash2 className="size-4 text-slate-ink" />} />
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between rounded-lg border border-line bg-cream/60 px-3 py-2.5 text-[12px]">
              <span className="text-slate-ink">Bills stored</span>
              <span className="font-semibold text-ink">{bills?.length ?? "—"}</span>
            </div>
            <Button variant="outline" size="sm" className="w-full" onClick={deleteBillData} disabled={!bills?.length || deletingData}>
              {deletingData ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
              Delete all bill data
            </Button>
            <p className="text-[11px] leading-relaxed text-slate-ink">
              Deleting a bill removes its file, audit, findings, and generated documents. Your account stays open.
            </p>
          </div>
        </Card>
      </div>

      <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-2xl border border-line bg-paper p-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-[13px] font-semibold text-ink">Sign out of this device</p>
          <p className="text-[12px] text-slate-ink">
            Your reports stay in your account. <Link href="/" className="font-semibold text-pine underline">Back to home</Link>
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={logout}>
          <LogOut className="size-3.5" />
          Sign out
        </Button>
      </div>
    </div>
  );
}
