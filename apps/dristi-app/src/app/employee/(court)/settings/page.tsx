import type { Metadata } from "next";

import { CourtSettingsScreen } from "@/components/employee/settings/court-settings-screen";

export const metadata: Metadata = { title: "Settings" };

/**
 * `/employee/settings` — a court login's personal Settings, from the gear at the rail's
 * foot. A client screen: who is signed in, and every preference it shows, live in
 * this browser (`lib/employee/session.ts`).
 */
export default async function CourtSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string | string[] }>;
}) {
  const { section } = await searchParams;
  return <CourtSettingsScreen initialSection={typeof section === "string" ? section : undefined} />;
}
