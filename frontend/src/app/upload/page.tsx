import type { Metadata } from "next";

import { RequireAuth } from "@/components/require-auth";
import { UploadView } from "@/components/upload-view";

export const metadata: Metadata = { title: "Audit a bill" };

export default function UploadPage() {
  return (
    <RequireAuth>
      <UploadView />
    </RequireAuth>
  );
}
