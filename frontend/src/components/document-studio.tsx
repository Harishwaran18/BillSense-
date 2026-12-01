"use client";

import { Check, Clipboard, Download, FileSignature, Loader2, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";

import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { api, toApiError } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import type { Artifact } from "@/lib/types";

type Kind = "negotiation_script" | "cancellation_letter";
type Tone = "firm" | "polite" | "urgent";

const kinds: Array<{ id: Kind; label: string; hint: string }> = [
  { id: "negotiation_script", label: "Negotiation script", hint: "Email or phone script asking for credits and the better rate." },
  { id: "cancellation_letter", label: "Cancellation letter", hint: "Ready-to-send notice to cancel optional add-ons." },
];

export function DocumentStudio({ auditId, initialArtifacts }: { auditId: string; initialArtifacts: Artifact[] }) {
  const [artifacts, setArtifacts] = useState<Artifact[]>(initialArtifacts);
  const [kind, setKind] = useState<Kind>("negotiation_script");
  const [tone, setTone] = useState<Tone>("firm");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const { push } = useToast();

  const current = useMemo(
    () => artifacts.find((artifact) => artifact.kind === kind && artifact.tone === tone) ?? artifacts.find((artifact) => artifact.kind === kind),
    [artifacts, kind, tone],
  );

  async function generate() {
    setBusy(true);
    setCopied(false);
    try {
      const { data, error, response } = await api.POST("/api/v1/audits/{audit_id}/artifacts", {
        params: { path: { audit_id: auditId } },
        body: { kind, tone, channel: "email" },
      });
      if (error || !data) throw toApiError(error, response.status);
      setArtifacts((items) => [data, ...items]);
      push({ title: "Document drafted", description: "Review the numbers, then copy or download it.", tone: "success" });
    } catch (error) {
      push({ title: "Could not draft the document", description: toApiError(error).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!current) return;
    await navigator.clipboard.writeText(current.body);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  function download() {
    if (!current) return;
    const blob = new Blob([current.body], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `billsense-${current.kind}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const active = kinds.find((item) => item.id === kind)!;
  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <p className="eyebrow">Document studio</p>
          <h2 className="mt-1 flex items-center gap-2 text-[16px] font-semibold text-ink">
            <FileSignature className="size-4 text-pine" /> Say it once, in writing
          </h2>
          <p className="mt-1 max-w-lg text-[12px] leading-relaxed text-slate-ink">{active.hint}</p>
        </div>
        <div className="flex gap-1 rounded-full border border-line bg-cream p-1">
          {kinds.map((item) => (
            <button
              key={item.id}
              onClick={() => setKind(item.id)}
              className={cn(
                "rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors",
                kind === item.id ? "bg-ink text-cream" : "text-slate-ink hover:text-ink",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid min-h-[420px] gap-0 lg:grid-cols-[1fr_270px]">
        <div className="border-b border-line p-5 lg:border-b-0 lg:border-r">
          {current ? (
            <pre className="max-h-[520px] overflow-auto whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-ink">
              {current.body}
            </pre>
          ) : (
            <div className="grid h-full min-h-[300px] place-items-center text-center">
              <div>
                <span className="mx-auto grid size-12 place-items-center rounded-full bg-mint/40 text-pine">
                  <Sparkles className="size-5" />
                </span>
                <p className="mt-4 text-[14px] font-semibold text-ink">No document drafted yet</p>
                <p className="mx-auto mt-1 max-w-xs text-[12px] leading-relaxed text-slate-ink">
                  BillSense will assemble your findings into a {active.label.toLowerCase()} using only verified line items.
                </p>
              </div>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-4 p-5">
          <div>
            <p className="eyebrow">Tone</p>
            <div className="mt-2 grid gap-1.5">
              {(["firm", "polite", "urgent"] as Tone[]).map((option) => (
                <button
                  key={option}
                  onClick={() => setTone(option)}
                  className={cn(
                    "flex items-center justify-between rounded-lg border px-3 py-2 text-left text-[12px] font-medium capitalize transition-colors",
                    tone === option ? "border-ink bg-ink text-cream" : "border-line bg-paper text-ink hover:border-ink/30",
                  )}
                >
                  {option}
                  {tone === option ? <Check className="size-3.5" /> : null}
                </button>
              ))}
            </div>
          </div>

          <Button onClick={generate} disabled={busy} className="w-full">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {busy ? "Drafting…" : current ? "Regenerate" : "Draft document"}
          </Button>

          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" size="sm" onClick={copy} disabled={!current}>
              {copied ? <Check className="size-3.5" /> : <Clipboard className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button variant="outline" size="sm" onClick={download} disabled={!current}>
              <Download className="size-3.5" /> Download
            </Button>
          </div>

          <p className="mt-auto text-[11px] leading-relaxed text-slate-ink">
            Amounts and plan names come from the parsed statement. If you use a language model, it drafts from the
            same verified facts — never from thin air.
          </p>
        </aside>
      </div>
    </section>
  );
}
