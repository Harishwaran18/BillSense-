"use client";

import { Menu, Upload, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useAuth } from "@/lib/auth";

const marketingLinks = [
  { href: "/#how", label: "How it works" },
  { href: "/plans", label: "Plan catalog" },
  { href: "/pricing", label: "Pricing" },
];

export function SiteNav() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);

  const appLinks = [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/audits", label: "Audits" },
    { href: "/plans", label: "Plans" },
    { href: "/alerts", label: "Alerts" },
    { href: "/settings", label: "Settings" },
  ];
  const links = user ? appLinks : marketingLinks;

  return (
    <header className="sticky top-0 z-50 border-b border-line/80 bg-cream/85 backdrop-blur-xl">
      <div className="page flex h-16 items-center justify-between gap-4">
        <Link href={user ? "/dashboard" : "/"} aria-label="BillSense home" onClick={() => setOpen(false)}>
          <Logo />
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "rounded-full px-3.5 py-2 text-[13px] font-medium text-slate-ink transition-colors hover:bg-ink/[0.05] hover:text-ink",
                pathname === link.href && "bg-ink/[0.05] text-ink",
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {loading ? (
            <div className="skeleton h-9 w-24 rounded-full" />
          ) : user ? (
            <>
              <Link
                href="/pricing"
                className="mr-1 hidden rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-slate-ink transition-colors hover:border-pine hover:text-pine lg:inline"
              >
                {user.tier === "pro" ? "Pro" : `${user.free_audits_remaining} free audit${user.free_audits_remaining === 1 ? "" : "s"}`}
              </Link>
              <ButtonLink href="/upload" size="sm" variant="primary">
                <Upload className="size-3.5" />
                Audit a bill
              </ButtonLink>
            </>
          ) : (
            <>
              <ButtonLink href="/login" size="sm" variant="ghost">
                Log in
              </ButtonLink>
              <ButtonLink href="/signup" size="sm" variant="primary">
                Get started
              </ButtonLink>
            </>
          )}
        </div>

        <button
          className="grid size-10 place-items-center rounded-full border border-line text-ink md:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {open ? (
        <div className="border-t border-line bg-paper md:hidden">
          <div className="page flex flex-col gap-1 py-3">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-ink/5"
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-2 flex gap-2 border-t border-line pt-3">
              {user ? (
                <ButtonLink href="/upload" size="sm" variant="accent" className="flex-1">
                  Audit a bill
                </ButtonLink>
              ) : (
                <>
                  <ButtonLink href="/login" size="sm" variant="outline" className="flex-1">
                    Log in
                  </ButtonLink>
                  <ButtonLink href="/signup" size="sm" variant="primary" className="flex-1">
                    Get started
                  </ButtonLink>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
