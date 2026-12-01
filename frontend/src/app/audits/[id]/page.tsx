import type { Metadata } from "next";

import { AuditDetailView } from "@/components/audit-detail-view";
import { RequireAuth } from "@/components/require-auth";

export const metadata: Metadata = { title: "Audit result" };

export default function AuditDetailPage() {
  return (
    <RequireAuth>
      <AuditDetailView />
    </RequireAuth>
  );
}
