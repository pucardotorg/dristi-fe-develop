"use client";

import * as React from "react";

import { useCourt } from "@/components/court/court-provider";
import { useCourtAccount } from "@/components/employee/use-court-account";
import { useCourtRole } from "@/components/employee/use-court-role";
import type { CourtAccountSettings } from "@/lib/employee/court-account-settings";
import {
  courtAccountSettingsOf,
  readCourtAccountSettings,
  serverCourtAccountSettings,
  subscribeToCourtAccountSettings,
  updateCourtAccountSettings,
} from "@/lib/employee/court-account-settings-store";
import { courtRoleLabel } from "@/lib/employee/content";

/** A username's Settings — for a screen that knows the username before anyone signs in. */
export function useCourtAccountSettingsFor(username: string): CourtAccountSettings {
  const all = React.useSyncExternalStore(
    subscribeToCourtAccountSettings,
    readCourtAccountSettings,
    serverCourtAccountSettings,
  );
  return courtAccountSettingsOf(all, username);
}

/** The live seat's Settings, and how to change them. */
export function useCourtAccountSettings(): [
  CourtAccountSettings,
  (change: (settings: CourtAccountSettings) => CourtAccountSettings) => void,
] {
  const { username } = useCourtAccount();
  const settings = useCourtAccountSettingsFor(username);
  return [settings, (change) => updateCourtAccountSettings(username, change)];
}

/** Name and designation as the court last approved them, over the directory's. */
export function useCourtProfile(): { name: string; designation: string; username: string } {
  const account = useCourtAccount();
  const seat = useCourtRole();
  const { court } = useCourt();
  const settings = useCourtAccountSettingsFor(account.username);
  return {
    name: settings.name ?? account.name,
    designation: settings.designation ?? courtRoleLabel(seat, court),
    username: account.username,
  };
}
