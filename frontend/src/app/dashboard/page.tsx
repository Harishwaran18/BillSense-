import type { Metadata } from "next";

import { DashboardView } from "@/components/dashboard-view";
import { RequireAuth } from "@/components/require-auth";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <RequireAuth>
      <DashboardView />
    </RequireAuth>
  );
}
