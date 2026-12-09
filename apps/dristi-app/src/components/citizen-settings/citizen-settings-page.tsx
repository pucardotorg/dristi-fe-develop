"use client";

import { useProfile } from "@/components/shell/profile";

import { CitizenSettingsScreen } from "./citizen-settings-screen";

type CitizenSettingsPageProps = {
  initialSection?: string;
};

/** Settings for the profile in use: litigant, advocate, or the demo clerk. */
export function CitizenSettingsPage({ initialSection }: CitizenSettingsPageProps) {
  const { profileRole } = useProfile();
  return (
    <CitizenSettingsScreen
      key={profileRole}
      profile={profileRole}
      initialSection={initialSection}
    />
  );
}
