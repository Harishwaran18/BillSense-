import type { Metadata } from "next";

import { AuditsView } from "@/components/audits-view";
import { RequireAuth } from "@/components/require-auth";

export const metadata: Metadata = { title: "Audits" };

export default function AuditsPage() {
  return (
    <RequireAuth>
      <AuditsView />
    </RequireAuth>
  );
}
