import type { Metadata } from "next";

import { CitizenSettingsPage } from "@/components/citizen-settings/citizen-settings-page";

export const metadata: Metadata = { title: "Settings" };

/**
 * `/settings` — a citizen account's Settings, from the gear at the rail's foot. Which
 * page shows depends on the profile in use, which only the browser knows.
 */
export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string | string[] }>;
}) {
  const { section } = await searchParams;
  return <CitizenSettingsPage initialSection={typeof section === "string" ? section : undefined} />;
}
