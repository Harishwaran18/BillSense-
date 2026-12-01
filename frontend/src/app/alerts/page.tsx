import type { Metadata } from "next";

import { AlertsView } from "@/components/alerts-view";
import { RequireAuth } from "@/components/require-auth";

export const metadata: Metadata = { title: "Monitoring alerts" };

export default function AlertsPage() {
  return (
    <RequireAuth>
      <AlertsView />
    </RequireAuth>
  );
}
