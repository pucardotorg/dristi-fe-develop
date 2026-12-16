"use client";

import * as React from "react";

import { ACCOUNT_NAME_KEY, CLERK_NAME_KEY, useProfile } from "@/components/shell/profile";
import { useLocalStorageValue, writeLocalStorageValue } from "@/hooks/use-local-storage-value";
import { registeredUserByName, SELF } from "@/lib/access/content";
import { toNationalMobile } from "@/lib/auth/mobile";
import { SELF_BAR } from "@/lib/bulk/clients";
import { VIEWER_CLERK_NAME } from "@/lib/cases/viewer";
import { advocateBarNumber, SANDBOX_ACCOUNT } from "@/lib/citizen-settings/account";
import type { CitizenAccountSettings } from "@/lib/citizen-settings/types";
import {
  loadCitizenSettings,
  readCitizenSettings,
  reloadCitizenSettings,
  retryCitizenSettingsSave,
  serverCitizenSettings,
  subscribeToCitizenSettings,
  updateCitizenSettings,
  type CitizenSettingsLoad,
} from "@/lib/citizen-settings/store";
import { SIGNED_IN_MOBILE_KEY } from "@/lib/filing/linked-complaints";

/** The mobile number this browser signed in with, as 10 digits, or "" for the sandbox. */
function useSignedInMobile(): string {
  return toNationalMobile(useLocalStorageValue(SIGNED_IN_MOBILE_KEY) ?? "");
}

/* The sandbox's own account is the demo advocate's, entered without signing in. */
const SANDBOX_MOBILE = toNationalMobile(SELF.phone);

/*
 * The demo clerk is someone else (`profile.tsx`), with an account of his own: his
 * Settings are kept under his number, never mixed into the advocate's.
 */
const CLERK_MOBILE = toNationalMobile(registeredUserByName(VIEWER_CLERK_NAME)?.phone ?? "");

/** Whose Settings these are: the clerk's while acting as him, otherwise the account's. */
function useAccountKey(): string {
  const { profileRole } = useProfile();
  const signedIn = useSignedInMobile();
  if (profileRole === "clerk") return CLERK_MOBILE || VIEWER_CLERK_NAME;
  return signedIn || SANDBOX_ACCOUNT;
}

/** The shared Settings, loaded for the account in use (again when it changes). */
function useLoadedSettings() {
  const account = useAccountKey();
  const loaded = React.useSyncExternalStore(
    subscribeToCitizenSettings,
    readCitizenSettings,
    serverCitizenSettings,
  );
  React.useEffect(() => loadCitizenSettings(account), [account]);
  return loaded;
}

/**
 * The signed-in account's Settings, and how to change them. The empty defaults until
 * they load; a change before then is dropped (`useCitizenSettingsLoad` says when).
 */
export function useCitizenAccountSettings(): [
  CitizenAccountSettings,
  (change: (settings: CitizenAccountSettings) => CitizenAccountSettings) => void,
] {
  return [useLoadedSettings().settings, updateCitizenSettings];
}

export type CitizenSettingsLoadState = {
  load: CitizenSettingsLoad;
  saveFailed: boolean;
  reload: () => void;
  retrySave: () => void;
};

/** Whether the Settings have loaded, and whether the last change was saved. */
export function useCitizenSettingsLoad(): CitizenSettingsLoadState {
  const { load, saveFailed } = useLoadedSettings();
  return { load, saveFailed, reload: reloadCitizenSettings, retrySave: retryCitizenSettingsSave };
}

export type CitizenProfile = {
  name: string;
  /** 10 digits: the number signed in with, or the sandbox account's. */
  mobile: string;
  email: string;
};

/**
 * Who the person in Settings is: the name the shell shows, and the mobile and email as
 * Settings last saved them.
 */
export function useCitizenProfile(): CitizenProfile {
  const { profileRole, displayName } = useProfile();
  const signedInMobile = useSignedInMobile();
  const [settings] = useCitizenAccountSettings();
  const signInMobile = profileRole === "clerk" ? CLERK_MOBILE : signedInMobile || SANDBOX_MOBILE;
  return {
    name: displayName,
    mobile: settings.mobile ?? signInMobile,
    email: settings.email ?? "",
  };
}

export type AdvocateBarDetails = {
  barNumber: string;
  /** The Bar Council ID's file, when this browser saw it sent; "" for one on file before. */
  barIdFileName: string;
};

/**
 * The Bar details the advocate profile holds: the last the court approved, else the ones
 * the litigant asked for the profile with, else the demo advocate's enrolment number.
 */
export function useAdvocateBarDetails(): AdvocateBarDetails {
  const [settings] = useCitizenAccountSettings();
  const request = settings.advocateRequest;
  return {
    barNumber: advocateBarNumber(settings, SELF_BAR),
    barIdFileName:
      settings.barDetails?.barIdFileName ??
      (request?.status === "approved" ? request.barIdFileName : ""),
  };
}

/** The name lives with the shell, so the rail and every greeting follow a change. */
export function saveAccountName(name: string): void {
  writeLocalStorageValue(ACCOUNT_NAME_KEY, name.trim());
}

/** The demo clerk's own name, kept apart from the account he works for. */
export function saveClerkName(name: string): void {
  writeLocalStorageValue(CLERK_NAME_KEY, name.trim());
}
