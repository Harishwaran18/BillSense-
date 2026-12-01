import type { Metadata } from "next";

import { Providers } from "@/components/providers";
import { SiteFooter } from "@/components/site-footer";
import { SiteNav } from "@/components/site-nav";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "BillSense — find the $40 a month you're losing",
    template: "%s · BillSense",
  },
  description:
    "Upload a utility, telecom, insurance, or subscription bill. BillSense audits every line item, flags billing errors and zombie subscriptions, and writes your negotiation script.",
  keywords: ["bill audit", "subscription audit", "overcharged", "negotiation letter", "utility bill"],
  icons: { icon: "/icon.svg" },
  openGraph: {
    title: "BillSense — the five-minute bill audit",
    description: "Find the money hiding in your bills. Line-item diffs, better rates, and a ready-to-send negotiation script.",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <div className="flex min-h-screen flex-col">
            <SiteNav />
            <main className="flex-1">{children}</main>
            <SiteFooter />
          </div>
        </Providers>
      </body>
    </html>
  );
}
