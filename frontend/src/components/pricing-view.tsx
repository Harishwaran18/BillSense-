"use client";

import { BadgeCheck, Check, Loader2, LockKeyhole, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";

import { useToast } from "@/components/toast";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { api, toApiError, unwrap } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { money, shortDate } from "@/lib/format";
import type { BillingStatus, CheckoutOut } from "@/lib/types";

const comparison = [
  ["Full line-item audit", true, true],
  ["Findings with evidence", true, true],
  ["Negotiation + cancellation documents", true, true],
  ["Markdown report export", true, true],
  ["Unlimited audits", false, true],
  ["Continuous monitoring alerts", false, true],
  ["Daily re-checks of completed audits", false, true],
  ["Priority LLM extraction (when configured)", false, true],
] as const;

export function PricingView() {
  const { user, refresh } = useAuth();
  const [interval, setInterval] = useState<"monthly" | "annual">("monthly");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const { push } = useToast();
  const { data, error } = useSWR<BillingStatus>(user ? "billing-status" : null, () =>
    unwrap<BillingStatus>(api.GET("/api/v1/billing/status")),
  );

  async function checkout() {
    if (!user) {
      router.push("/signup?next=/pricing");
      return;
    }
    setBusy(true);
    try {
      const session = await unwrap<CheckoutOut>(api.POST("/api/v1/billing/checkout", { body: { interval } }));
      if (session.mode === "stripe") {
        window.location.assign(session.checkout_url);
        return;
      }
      await refresh();
      push({ title: "Pro activated", description: "Unlimited audits and monitoring are now active.", tone: "success" });
      router.push("/dashboard?upgraded=1");
    } catch (caught) {
      push({ title: "Checkout unavailable", description: toApiError(caught).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    setBusy(true);
    try {
      await unwrap(api.POST("/api/v1/billing/cancel"));
      await refresh();
      push({ title: "Subscription cancelled", description: "You keep your existing audits and reports.", tone: "info" });
    } catch (caught) {
      push({ title: "Could not cancel", description: toApiError(caught).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  const isPro = data?.tier === "pro" || user?.tier === "pro";
  const annual = interval === "annual";

  return (
    <div className="page py-10">
      <PageHeader
        eyebrow="Pricing"
        title="One saved bill pays for the year."
        description="Start with a free audit. Upgrade only when you want the watch to continue — unlimited statements and continuous monitoring."
        action={data ? <Badge tone={isPro ? "good" : "info"} dot>{isPro ? "Pro active" : `${data.free_audits_remaining} free audit${data.free_audits_remaining === 1 ? "" : "s"}`}</Badge> : null}
      />

      {error ? <p className="mt-4 text-[12px] text-coral">{toApiError(error).message}</p> : null}

      <div className="mt-8 flex justify-center">
        <div className="flex rounded-full border border-line bg-paper p-1">
          {(["monthly", "annual"] as const).map((option) => (
            <button
              key={option}
              onClick={() => setInterval(option)}
              className={cn(
                "rounded-full px-4 py-1.5 text-[12px] font-semibold capitalize transition-colors",
                interval === option ? "bg-ink text-cream" : "text-slate-ink hover:text-ink",
              )}
            >
              {option}
              {option === "annual" ? <span className="ml-1.5 rounded-full bg-mint/40 px-1.5 py-0.5 text-[10px] text-pine">Save 27%</span> : null}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto mt-6 grid max-w-4xl gap-5 lg:grid-cols-2">
        <Card className="flex flex-col p-7">
          <div className="flex items-center justify-between">
            <p className="eyebrow">Free</p>
            <Badge tone="neutral">One audit</Badge>
          </div>
          <p className="num mt-4 text-5xl font-semibold text-ink">$0</p>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-ink">A complete audit with documents. No card, no trial clock.</p>
          <ul className="mt-6 flex-1 space-y-2.5 text-[13px] text-ink">
            {["One full line-item audit", "All findings and evidence", "Negotiation script and cancellation letter", "Exportable markdown report"].map((item) => (
              <li key={item} className="flex items-start gap-2"><Check className="mt-0.5 size-3.5 text-mint-strong" /> {item}</li>
            ))}
          </ul>
          {user ? (
            isPro ? <Button variant="outline" className="mt-7 w-full" disabled>Included in Pro</Button>
              : <ButtonLink href="/upload" variant="outline" className="mt-7 w-full">Use your free audit</ButtonLink>
          ) : (
            <ButtonLink href="/signup" variant="outline" className="mt-7 w-full">Create a free account</ButtonLink>
          )}
        </Card>

        <div className="relative flex flex-col rounded-2xl border border-line-dark bg-pine p-7 text-cream">
          <div className="pointer-events-none absolute -right-10 -top-12 size-48 rounded-full bg-mint/20 blur-3xl" aria-hidden />
          <div className="relative flex flex-1 flex-col">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-mint">Pro</p>
              <Badge tone="dark" className="border-white/15 bg-white/10 text-mint">Continuous</Badge>
            </div>
            <div className="mt-4 flex items-end gap-2">
              <p className="num text-5xl font-semibold">{money(annual ? data?.price_annual ?? 79 : data?.price_monthly ?? 9, { cents: false })}</p>
              <p className="mb-1.5 text-[12px] text-cream/55">/{annual ? "year" : "month"}</p>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-cream/65">Unlimited audits, daily monitoring, and a feed that tells you when a better rate appears.</p>
            <ul className="mt-6 flex-1 space-y-2.5 text-[13px] text-cream/85">
              {["Unlimited bill audits", "Continuous monitoring + alerts", "Re-check historical bills", "Priority LLM extraction when configured", "Cancel any time"].map((item) => (
                <li key={item} className="flex items-start gap-2"><BadgeCheck className="mt-0.5 size-3.5 text-mint" /> {item}</li>
              ))}
            </ul>
            {isPro ? (
              <div className="mt-7">
                <div className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] text-cream/70">
                  Renews {data?.subscription_renews_at ? shortDate(data.subscription_renews_at) : "—"}
                </div>
                <Button variant="outline" className="mt-2 w-full border-white/20 text-cream hover:bg-white/10" onClick={cancel} disabled={busy}>
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <LockKeyhole className="size-4" />} Cancel subscription
                </Button>
              </div>
            ) : (
              <Button variant="accent" className="mt-7 w-full" onClick={checkout} disabled={busy}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                {busy ? "Opening checkout…" : "Upgrade to Pro"}
              </Button>
            )}
            <p className="mt-3 text-center text-[10px] text-cream/40">
              {data?.dev_upgrade_available ? "Development mode: checkout activates instantly." : "Secure checkout via Stripe."}
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-10 max-w-4xl">
        <Card className="overflow-hidden">
          <div className="grid grid-cols-[1fr_90px_90px] border-b border-line bg-cream/50 px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-ink">
            <span>What you get</span><span className="text-center">Free</span><span className="text-center">Pro</span>
          </div>
          {comparison.map(([label, free, pro]) => (
            <div key={label} className="grid grid-cols-[1fr_90px_90px] border-b border-line px-4 py-3 text-[12px] text-ink last:border-0">
              <span>{label}</span>
              <span className="text-center text-slate-ink">{free ? <Check className="mx-auto size-4 text-mint-strong" /> : "—"}</span>
              <span className="text-center">{pro ? <Check className="mx-auto size-4 text-mint-strong" /> : "—"}</span>
            </div>
          ))}
        </Card>
        <p className="mt-4 text-center text-[11px] text-slate-ink">Prices in USD. Pro is a recurring subscription; cancel any time and keep every report you generated.</p>
      </div>
    </div>
  );
}
