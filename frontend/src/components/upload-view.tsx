"use client";

import { Check, FileText, Lock, ScanLine, Sparkles, UploadCloud } from "lucide-react";

import { SamplePicker } from "@/components/sample-picker";
import { UploadDropzone } from "@/components/upload-dropzone";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { useAuth } from "@/lib/auth";

export function UploadView() {
  const { user } = useAuth();
  const remaining = user?.free_audits_remaining ?? 0;

  return (
    <div className="page py-10">
      <PageHeader
        eyebrow="New audit"
        title="Drop the bill. We'll do the reading."
        description="Utility, telecom, insurance, or subscription. Text-based PDFs and TXT files work best; photographed bills need a configured cloud OCR provider."
        action={
          user?.tier === "pro" ? (
            <Badge tone="good" dot>Pro · unlimited audits</Badge>
          ) : (
            <Badge tone={remaining > 0 ? "info" : "fair"} dot>
              {remaining > 0 ? `${remaining} free audit remaining` : "Free audit used"}
            </Badge>
          )
        }
      />

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-5">
          <UploadDropzone />

          <div className="flex items-start gap-3 rounded-xl border border-line bg-paper px-4 py-3">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-mint/35 text-pine">
              <Lock className="size-4" />
            </span>
            <div>
              <p className="text-[12px] font-semibold text-ink">Private by default</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-ink">
                Files are stored under an unguessable key with encryption at rest. The original is downloadable
                only through a signed link that expires in 15 minutes. Account numbers are masked after extraction.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <p className="eyebrow">Supported</p>
            <ul className="mt-3 space-y-2.5 text-[12px] text-ink">
              {[
                "PDF with a text layer",
                "Plain text or exported statement",
                "Utility, telecom, insurance, subscription",
                "Up to 15 MB per file",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2"><Check className="mt-0.5 size-3.5 text-mint-strong" /> {item}</li>
              ))}
            </ul>
            <div className="mt-4 border-t border-line pt-3">
              <p className="flex items-center gap-2 text-[11px] text-slate-ink"><FileText className="size-3.5" /> Scanned image-only PDFs need OCR.</p>
              <p className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-ink"><ScanLine className="size-3.5" /> Set OCR_PROVIDER=textract to enable it.</p>
            </div>
          </Card>

          {user?.tier !== "pro" ? (
            <div className="rounded-2xl border border-line-dark bg-pine p-5 text-cream">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint">Need more?</p>
              <p className="display mt-2 text-2xl leading-tight">Pro removes the one-audit limit and watches the bills for you.</p>
              <ul className="mt-3 space-y-2 text-[12px] text-cream/70">
                <li className="flex items-start gap-2"><Sparkles className="mt-0.5 size-3.5 text-mint" /> Unlimited audits</li>
                <li className="flex items-start gap-2"><Sparkles className="mt-0.5 size-3.5 text-mint" /> Continuous monitoring alerts</li>
                <li className="flex items-start gap-2"><Sparkles className="mt-0.5 size-3.5 text-mint" /> $9/month or $79/year</li>
              </ul>
              <ButtonLink href="/pricing" variant="accent" size="sm" className="mt-4 w-full">Upgrade</ButtonLink>
            </div>
          ) : (
            <div className="rounded-2xl border border-mint-strong/40 bg-mint/25 p-5">
              <p className="text-[12px] font-semibold text-ink">Pro is active</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-ink">
                Upload as many statements as you need. Monitoring will re-check completed audits daily.
              </p>
              <ButtonLink href="/alerts" variant="outline" size="sm" className="mt-3 w-full">Open monitoring</ButtonLink>
            </div>
          )}
        </div>
      </div>

      <div className="mt-14">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow">No bill handy?</p>
            <h2 className="display mt-1 text-3xl text-ink">Audit a sample statement</h2>
            <p className="mt-1 text-[13px] text-slate-ink">Four statements, four different audit shapes. One click each.</p>
          </div>
          <ButtonLink href="/plans" variant="outline" size="sm">
            <UploadCloud className="size-3.5" /> Browse the plan catalog
          </ButtonLink>
        </div>
        <div className="mt-5">
          <SamplePicker />
        </div>
      </div>
    </div>
  );
}
