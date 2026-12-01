"use client";

import { Download, Loader2 } from "lucide-react";
import { useState } from "react";

import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { api, toApiError } from "@/lib/api/client";

export function DownloadReport({ auditId }: { auditId: string }) {
  const [busy, setBusy] = useState(false);
  const { push } = useToast();

  async function download() {
    setBusy(true);
    try {
      const { data, error, response } = await api.GET("/api/v1/audits/{audit_id}/export", {
        params: { path: { audit_id: auditId } },
        parseAs: "blob",
      });
      if (error || !data) throw toApiError(error, response.status);
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `billsense-audit-${auditId.slice(0, 8)}.md`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      push({ title: "Export failed", description: toApiError(error).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={download} disabled={busy}>
      {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
      Export report
    </Button>
  );
}
