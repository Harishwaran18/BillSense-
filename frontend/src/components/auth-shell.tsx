import { BadgeCheck, FileSignature, ScanLine, ShieldCheck } from "lucide-react";

import { Logo } from "@/components/logo";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-cream">
      <div className="page grid min-h-[calc(100vh-4rem)] items-center gap-12 py-12 lg:grid-cols-[1fr_1fr]">
        <div className="mx-auto w-full max-w-md">{children}</div>
        <div className="relative hidden overflow-hidden rounded-3xl border border-line-dark bg-pine p-10 text-cream lg:block">
          <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-mint/20 blur-3xl" aria-hidden />
          <div className="relative">
            <Logo inverted />
            <h2 className="display mt-14 text-4xl leading-[1.05]">
              The bill is a
              <br />
              financial document.
              <br />
              <span className="text-mint">Treat it like one.</span>
            </h2>
            <p className="mt-5 max-w-sm text-[14px] leading-relaxed text-cream/65">
              Line-item extraction, arithmetic checks, published-plan benchmarks, and a negotiation document
              you can send today.
            </p>
            <div className="mt-10 space-y-4">
              {[
                { icon: ScanLine, label: "Every line item parsed and validated" },
                { icon: BadgeCheck, label: "Findings backed by rule + evidence" },
                { icon: FileSignature, label: "Negotiation script, not just a score" },
                { icon: ShieldCheck, label: "Masked accounts, expiring downloads" },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-3 text-[13px] text-cream/80">
                  <span className="grid size-8 place-items-center rounded-lg bg-white/[0.07] text-mint">
                    <item.icon className="size-4" />
                  </span>
                  {item.label}
                </div>
              ))}
            </div>
            <div className="mt-12 rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <p className="display text-lg text-cream">“Nine findings on a single phone bill. The script paid for itself before lunch.”</p>
              <p className="mt-2 text-[11px] uppercase tracking-[0.16em] text-cream/40">Sample audit narrative</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
