import type { Metadata } from "next";
import { Suspense } from "react";

import { SandboxGatewayScreen } from "@/components/payments/sandbox-gateway-screen";

export const metadata: Metadata = { title: "Sandbox payment" };

/**
 * `/payments/sandbox` — the sandbox's stand-in for e-GRAS and the bank, outside the app's
 * shell as the gateway's own page is. Not found in any build that is not the sandbox.
 */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <SandboxGatewayScreen />
    </Suspense>
  );
}
