import type { Metadata } from "next";

import { SignScreen } from "@/components/employee/sign-screen";
import { signKindFrom } from "@/lib/employee/sign";

export const metadata: Metadata = { title: "Sign" };

/**
 * `/employee/sign` — the rail's one Sign row: forms, bail bonds, witness depositions and
 * evidence behind a pill per kind (`?kind=`). Each kind's own route still opens alone.
 */
export default async function EmployeeSignPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string | string[] }>;
}) {
  const { kind } = await searchParams;
  return <SignScreen kind={signKindFrom(typeof kind === "string" ? kind : undefined)} />;
}
