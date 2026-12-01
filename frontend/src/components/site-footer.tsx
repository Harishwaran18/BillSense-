import Link from "next/link";

import { Logo } from "@/components/logo";

import { API_BASE_URL } from "@/lib/api/client";

export function SiteFooter() {
  return (
    <footer className="mt-24 bg-pine text-cream">
      <div className="page grid gap-12 py-14 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Logo inverted />
          <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-cream/65">
            A five-minute audit for the bills nobody reads closely. Built for utility, telecom, insurance, and
            subscription statements.
          </p>
          <p className="mt-6 text-[11px] uppercase tracking-[0.18em] text-cream/40">Not financial advice</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint">Product</p>
          <ul className="mt-4 space-y-2.5 text-[13px] text-cream/70">
            <li><Link className="hover:text-cream" href="/#how">How it works</Link></li>
            <li><Link className="hover:text-cream" href="/plans">Plan catalog</Link></li>
            <li><Link className="hover:text-cream" href="/pricing">Pricing</Link></li>
            <li><Link className="hover:text-cream" href="/upload">Audit a bill</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint">Developers</p>
          <ul className="mt-4 space-y-2.5 text-[13px] text-cream/70">
            <li><a className="hover:text-cream" href={`${API_BASE_URL}/docs`}>API docs</a></li>
            <li><a className="hover:text-cream" href={`${API_BASE_URL}/api/v1/health`}>Service health</a></li>
            <li><Link className="hover:text-cream" href="/plans">Open catalog</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint">Privacy</p>
          <ul className="mt-4 space-y-2.5 text-[13px] text-cream/70">
            <li>Bills encrypted at rest</li>
            <li>Signed, expiring downloads</li>
            <li>Delete any bill on demand</li>
            <li>No sale of user data</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="page flex flex-col gap-2 py-5 text-[12px] text-cream/45 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} BillSense. All rights reserved.</p>
          <p>Every audit is traceable end to end.</p>
        </div>
      </div>
    </footer>
  );
}
