import type { Metadata } from "next";
import AdminGate from "@/components/onboarding/AdminGate";
import { ConsoleData } from "@/components/console/data";
import { Shell } from "@/components/console/Shell";

export const metadata: Metadata = { title: "HR console · Focus Realm" };

/**
 * The founders' console. The gate, the data and the frame live here, above the
 * pages, so moving between pages changes only what is inside the frame. The
 * gate still asks every time the console is opened (AdminGate.tsx).
 */
export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  return (
    // Read when the site is built, as in next.config.ts: these pages stay static.
    <AdminGate onHub={Boolean(process.env.FOCUS_REALM_HUB_URL)}>
      <ConsoleData>
        <Shell>{children}</Shell>
      </ConsoleData>
    </AdminGate>
  );
}
