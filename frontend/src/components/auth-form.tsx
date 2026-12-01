"use client";

import { ArrowRight, Loader2, Sparkles, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { api, toApiError } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";

const inputClass =
  "h-11 w-full rounded-lg border border-line bg-paper px-3.5 text-[14px] text-ink placeholder:text-slate-ink/60 focus:border-pine focus:outline-none";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const router = useRouter();
  const { user, login, register, demo } = useAuth();
  const { push } = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);

  function nextPath() {
    if (typeof window === "undefined") return "/dashboard";
    const next = new URLSearchParams(window.location.search).get("next");
    return next && next.startsWith("/") ? next : "/dashboard";
  }

  useEffect(() => {
    if (user) router.replace(nextPath());
  }, [user, router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (isSignup) await register(email, password, fullName);
      else await login(email, password);
      router.push(nextPath());
    } catch (caught) {
      setError(toApiError(caught).message);
    } finally {
      setBusy(false);
    }
  }

  async function runDemo() {
    setDemoBusy(true);
    setError(null);
    try {
      await demo();
      const { data, error, response } = await api.POST("/api/v1/bills/demo", {
        body: { sample_id: "northwind_wireless" },
      });
      if (error || !data) throw toApiError(error, response.status);
      push({ title: "Sample audit ready", description: "Explore the findings and document studio.", tone: "success" });
      router.push(`/audits/${data.audit.id}`);
    } catch (caught) {
      setError(toApiError(caught).message);
      setDemoBusy(false);
    }
  }

  return (
    <div className="card p-6 sm:p-8">
      <p className="eyebrow">{isSignup ? "Create an account" : "Welcome back"}</p>
      <h1 className="display mt-2 text-3xl text-ink">
        {isSignup ? "Start with one bill." : "Pick up your audit."}
      </h1>
      <p className="mt-2 text-[13px] leading-relaxed text-slate-ink">
        {isSignup
          ? "One free audit. No card. Upgrade only if monitoring earns it."
          : "Sign in to see your findings, documents, and monitoring alerts."}
      </p>

      <form onSubmit={submit} className="mt-7 space-y-4">
        {isSignup ? (
          <label className="block">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-ink">Name</span>
            <input
              className={`${inputClass} mt-1.5`}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Alex Rivera"
              autoComplete="name"
              maxLength={120}
            />
          </label>
        ) : null}
        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-ink">Email</span>
          <input
            className={`${inputClass} mt-1.5`}
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-ink">Password</span>
          <input
            className={`${inputClass} mt-1.5`}
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="At least 8 characters"
            autoComplete={isSignup ? "new-password" : "current-password"}
          />
        </label>

        {error ? (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-coral/35 bg-coral/[0.07] px-3 py-2.5 text-[12px] text-[#a63a25]">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" /> {error}
          </div>
        ) : null}

        <Button type="submit" className="w-full" size="lg" disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
          {busy ? "Working…" : isSignup ? "Create account" : "Sign in"}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.14em] text-slate-ink">
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>

      <Button variant="outline" className="w-full" onClick={runDemo} disabled={demoBusy}>
        {demoBusy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
        {demoBusy ? "Building a sample audit…" : "Try a sample audit without signing up"}
      </Button>

      <p className="mt-6 text-center text-[12px] text-slate-ink">
        {isSignup ? "Already have an account?" : "New to BillSense?"}{" "}
        <Link href={isSignup ? "/login" : "/signup"} className="font-semibold text-pine underline">
          {isSignup ? "Log in" : "Create one"}
        </Link>
      </p>
    </div>
  );
}
