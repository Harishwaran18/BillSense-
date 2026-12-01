import type { Metadata } from "next";

import { PlansView } from "@/components/plans-view";

export const metadata: Metadata = { title: "Plan catalog" };

export default function PlansPage() {
  return <PlansView />;
}
