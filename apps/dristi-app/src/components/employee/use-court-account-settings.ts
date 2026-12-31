"use client";

import * as React from "react";

import { useCourt } from "@/components/court/court-provider";
import { useCourtAccount } from "@/components/employee/use-court-account";
import { useCourtRole } from "@/components/employee/use-court-role";
import type { CourtAccountSettings } from "@/lib/employee/court-account-settings";
import {
  loadCourtSettings,
  readCourtSettings,
  reloadCourtSettings,
  retryCourtSettingsSave,
  serverCourtSettings,
  subscribeToCourtSettings,
  updateCourtSettings,
  type CourtSettingsLoad,
} from "@/lib/court-settings/store";
import { courtRoleLabel } from "@/lib/employee/content";

/** The shared Settings, loaded for the live seat's login (again when the seat changes). */
function useLoadedSettings() {
  const { username } = useCourtAccount();
  const loaded = React.useSyncExternalStore(
    subscribeToCourtSettings,
    readCourtSettings,
    serverCourtSettings,
  );
  React.useEffect(() => loadCourtSettings(username), [username]);
  return loaded;
}

/**
 * The live seat's Settings, and how to change them. The empty defaults until they load;
 * a change before then is dropped (`useCourtSettingsLoad` says when).
 */
export function useCourtAccountSettings(): [
  CourtAccountSettings,
  (change: (settings: CourtAccountSettings) => CourtAccountSettings) => void,
] {
  return [useLoadedSettings().settings, updateCourtSettings];
}

export type CourtSettingsLoadState = {
  load: CourtSettingsLoad;
  saveFailed: boolean;
  reload: () => void;
  retrySave: () => void;
};

/** Whether the Settings have loaded, and whether the last change was saved. */
export function useCourtSettingsLoad(): CourtSettingsLoadState {
  const { load, saveFailed } = useLoadedSettings();
  return { load, saveFailed, reload: reloadCourtSettings, retrySave: retryCourtSettingsSave };
}

/** Name and designation as the court's records hold them; Settings only shows them. */
export function useCourtProfile(): { name: string; designation: string; username: string } {
  const account = useCourtAccount();
  const seat = useCourtRole();
  const { court } = useCourt();
  return {
    name: account.name,
    designation: courtRoleLabel(seat, court),
    username: account.username,
  };
}
