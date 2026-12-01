"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useDeferredValue, useState } from "react";
import useSWR from "swr";

import { PlanCard } from "@/components/plan-card";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { api, toApiError, unwrap } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import type { PlanSearchItem, PlanSearchOut } from "@/lib/types";

const categories = [
  { value: "", label: "All bills" },
  { value: "telecom", label: "Telecom" },
  { value: "utility", label: "Utility" },
  { value: "insurance", label: "Insurance" },
  { value: "subscription", label: "Subscription" },
];

const prices = [
  { value: "", label: "Any price" },
  { value: "40", label: "Under $40" },
  { value: "80", label: "Under $80" },
  { value: "120", label: "Under $120" },
];

export function PlansView() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const deferredQuery = useDeferredValue(query);

  const key = `plans:${deferredQuery}:${category}:${maxPrice}`;
  const { data, error, isLoading } = useSWR(key, () =>
    unwrap<PlanSearchOut>(api.GET("/api/v1/plans", {
      params: {
        query: {
          q: deferredQuery,
          category: category || undefined,
          max_price: maxPrice ? Number(maxPrice) : undefined,
          limit: 60,
        },
      },
    })),
  );

  const items = (data?.items ?? []) as PlanSearchItem[];

  return (
    <div className="page py-10">
      <PageHeader
        eyebrow="Public plan catalog"
        title="The benchmark is public."
        description="BillSense matches your service type and features before comparing price. Search the same catalog the audit uses — no hidden scoring."
        action={<Badge tone="info">{items.length} plans in view</Badge>}
      />

      <Card className="mt-6 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-ink" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search “unlimited mobile data”, “full coverage auto”, “time of use”…"
              className="h-10 w-full rounded-lg border border-line bg-cream/70 pl-9 pr-9 text-[13px] text-ink placeholder:text-slate-ink/60 focus:border-pine focus:outline-none"
            />
            {query ? (
              <button onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-ink hover:text-ink">
                <X className="size-4" />
              </button>
            ) : null}
          </label>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((option) => (
              <button
                key={option.value}
                onClick={() => setCategory(option.value)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors",
                  category === option.value ? "border-ink bg-ink text-cream" : "border-line bg-paper text-slate-ink hover:border-ink/30",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-[11px] text-slate-ink">
            <SlidersHorizontal className="size-3.5" />
            <select
              value={maxPrice}
              onChange={(event) => setMaxPrice(event.target.value)}
              className="h-9 rounded-lg border border-line bg-paper px-2.5 text-[12px] text-ink focus:border-pine focus:outline-none"
            >
              {prices.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        </div>
      </Card>

      {isLoading && !data ? (
        <div className="mt-6"><PageSkeleton /></div>
      ) : error ? (
        <Card className="mt-6 p-8 text-center">
          <p className="text-[14px] font-semibold text-ink">Could not load the catalog</p>
          <p className="mt-1 text-[12px] text-slate-ink">{toApiError(error).message}</p>
        </Card>
      ) : items.length ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => <PlanCard key={item.plan.id} plan={item.plan} savings={item.monthly_savings} />)}
        </div>
      ) : (
        <Card className="mt-6 p-10 text-center">
          <p className="text-[14px] font-semibold text-ink">No plans match those filters</p>
          <p className="mt-1 text-[12px] text-slate-ink">Try a broader service description or remove the price cap.</p>
        </Card>
      )}

      <p className="mt-8 max-w-3xl text-[11px] leading-relaxed text-slate-ink">
        Catalog rows include an effective date and source URL. The demo source URLs point to a documentation host;
        replace them with official tariff pages before relying on a specific price. Comparisons never assume a
        cheaper plan is equivalent — the service type and core features must match.
      </p>
    </div>
  );
}
