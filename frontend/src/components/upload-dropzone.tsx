"use client";

import { FileText, Loader2, UploadCloud, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { api, toApiError } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";

const MAX_BYTES = 15 * 1024 * 1024;

export function UploadDropzone() {
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<"idle" | "uploading" | "auditing">("idle");
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { refresh } = useAuth();
  const { push } = useToast();

  function choose(next: File | null) {
    if (!next) return;
    const suffix = next.name.toLowerCase().split(".").pop();
    if (!["pdf", "txt"].includes(suffix ?? "")) {
      push({ title: "Unsupported file", description: "Upload a PDF or TXT bill.", tone: "error" });
      return;
    }
    if (next.size > MAX_BYTES) {
      push({ title: "File is too large", description: "Bill files must be under 15 MB.", tone: "error" });
      return;
    }
    setFile(next);
  }

  async function submit() {
    if (!file || busy) return;
    setBusy(true);
    setStage("uploading");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const request = api.POST("/api/v1/bills", {
        body: { file: file.name },
        bodySerializer: () => formData,
      });
      setStage("auditing");
      const { data, error, response } = await request;
      if (error || !data) throw toApiError(error, response.status);
      await refresh();
      router.push(`/audits/${data.audit.id}`);
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 402) {
        push({ title: "Free audit used", description: apiError.message, tone: "info" });
        router.push("/pricing");
      } else {
        push({ title: "Upload failed", description: apiError.message, tone: "error" });
        setBusy(false);
        setStage("idle");
      }
    }
  }

  return (
    <div className="card p-5 sm:p-6">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          choose(event.dataTransfer.files?.[0] ?? null);
        }}
        className={cn(
          "grid cursor-pointer place-items-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors",
          dragging ? "border-mint-strong bg-mint/20" : "border-line bg-cream/45 hover:border-ink/30",
        )}
      >
        <span className="grid size-12 place-items-center rounded-full bg-ink text-mint">
          <UploadCloud className="size-5" />
        </span>
        <p className="mt-4 text-[15px] font-semibold text-ink">Drop a bill here, or choose a file</p>
        <p className="mt-1 text-[12px] text-slate-ink">PDF or TXT · up to 15 MB · encrypted at rest</p>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.txt,application/pdf,text/plain"
          className="sr-only"
          onChange={(event) => choose(event.target.files?.[0] ?? null)}
        />
      </div>

      {file ? (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-paper p-3">
          <span className="grid size-9 place-items-center rounded-lg bg-mint/40 text-pine">
            <FileText className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-ink">{file.name}</p>
            <p className="text-[11px] text-slate-ink">{(file.size / 1024).toFixed(1)} KB</p>
          </div>
          {!busy ? (
            <button onClick={() => setFile(null)} className="text-slate-ink hover:text-ink" aria-label="Remove file">
              <X className="size-4" />
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] leading-relaxed text-slate-ink">
          {busy
            ? stage === "uploading"
              ? "Securing your document…"
              : "Extracting line items and benchmarking plans…"
            : "We parse the text layer, validate every line item, and benchmark against the live catalog."}
        </p>
        <Button onClick={submit} disabled={!file || busy} size="md" className="shrink-0">
          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
          {busy ? "Working…" : "Run the audit"}
        </Button>
      </div>
    </div>
  );
}
