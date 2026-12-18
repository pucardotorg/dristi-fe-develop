"use client";

import * as React from "react";

import { useFlag } from "@/components/flags/flags-provider";
import type { SubmittedId } from "@/components/home/add-id-dialog";
import { ProfileSettings, type AdvocateRequestDetails } from "@/components/home/profile-settings";
import { useLocale } from "@/components/shell/locale";
import { ACCOUNT_NAME_KEY, useProfile } from "@/components/shell/profile";
import { writeLocalStorageValue } from "@/hooks/use-local-storage-value";
import { VIEWER_CLERK_NAME } from "@/lib/cases/viewer";
import { AUTH_SOURCE } from "@/lib/data/source";
import { useAccountDetails, type UseAccountDetails } from "@/lib/settings/use-account-details";
import { useRegistrationDocument } from "@/lib/settings/use-registration-document";

/**
 * Settings on the new shell. The name and the advocate's or clerk's details come from
 * `GET /users/me`; the profile role + switch from the shell's ProfileProvider. The
 * id-upload and advocate-request (elevate) state is local demo state until a real
 * account service lands. This is where a litigant elevates to an advocate profile.
 */
export default function Page() {
  const { locale } = useLocale();
  const {
    profileRole,
    advocateProfileAvailable,
    accountName,
    setProfileRole,
    enableAdvocateProfile,
  } = useProfile();
  const canSwitchProfile = useFlag("FF_SWITCH_PROFILE");
  const fetched = useAccountDetails();
  /* The sandbox keeps its sign-in in memory, so after a reload it answers "session
     expired" (as `returning-session.ts` allows for). There, Settings trusts what sign-in
     stored instead of showing an error: the role and the name, without a number. */
  const account: UseAccountDetails =
    AUTH_SOURCE === "sandbox" && fetched.status === "error" && fetched.sessionExpired
      ? {
          status: "ready",
          details: {
            kind: profileRole,
            name: accountName,
            registrationNumber: null,
            approvalStatus: null,
          },
          retry: fetched.retry,
        }
      : fetched;
  const freshName = account.status === "ready" ? account.details.name : null;
  // Only an advocate or clerk registered with a bar ID; a litigant never asks for one.
  const registrationDocument = useRegistrationDocument(
    account.status === "ready" && account.details.kind !== "litigant",
  );

  // Sign-in stored the name once; keep it in step so the rail shows the current one.
  React.useEffect(() => {
    if (freshName) writeLocalStorageValue(ACCOUNT_NAME_KEY, freshName);
  }, [freshName]);

  const [idSubmitted, setIdSubmitted] = React.useState(true);
  const [submittedId, setSubmittedId] = React.useState<SubmittedId | null>(null);
  const [advocateRequest, setAdvocateRequest] = React.useState<AdvocateRequestDetails | null>(null);

  // The demo clerk is someone else (see `profile.tsx`): his name, as the rail shows it.
  const profileName = profileRole === "clerk" ? VIEWER_CLERK_NAME : (freshName ?? accountName);

  return (
    <ProfileSettings
      locale={locale}
      profileName={profileName}
      idSubmitted={idSubmitted}
      submittedId={submittedId}
      advocateRequest={advocateRequest}
      profileRole={profileRole}
      advocateProfileAvailable={advocateProfileAvailable}
      canSwitchProfile={canSwitchProfile}
      account={account}
      registrationDocument={registrationDocument}
      onIdSubmitted={(submission) => {
        setSubmittedId(submission);
        setIdSubmitted(true);
      }}
      onProfileCompleted={() => {}}
      onAdvocateRequest={(details) => {
        setAdvocateRequest(details);
        // Demo: the approval lands a moment later, and the advocate profile becomes
        // switchable. In production this waits on the Bar Council verification.
        window.setTimeout(() => enableAdvocateProfile(), 3000);
      }}
      onSwitchProfile={setProfileRole}
    />
  );
}
