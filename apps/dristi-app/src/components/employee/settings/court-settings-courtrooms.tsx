"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { useCourt } from "@/components/court/court-provider";
import { useCourtAccount } from "@/components/employee/use-court-account";
import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
import { useCourtRole } from "@/components/employee/use-court-role";
import { notify } from "@/components/feedback";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsControlRow } from "@/components/settings/settings-control-row";
import { SettingsRow } from "@/components/settings/settings-row";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { requestStatus, signInCourtroomFor } from "@/lib/employee/court-account-settings";
import { ROLE_AREA_LABEL, rolesByArea, STAFF_ROLE_LABEL } from "@/lib/employee/court-settings";
import { rolesOf } from "@/lib/employee/seat-roles";
import { courtroomsFor } from "@/lib/employee/sign-in";

import { CourtSettingsRequestStatus } from "./court-settings-request-status";
import { CourtSettingsRequestAction } from "./court-settings-request-action";
import { CourtSettingsManagedNote } from "./court-settings-managed-note";

/**
 * The courtrooms this login is mapped to and the roles it holds there — what decides what
 * it can do (RLE-08). The court's staff records hold them, so the heading carries Request
 * a change (RLE-03, REG-38). An account with several rooms chooses, apart from that,
 * which one sign-in opens on (REG-36).
 */
export function CourtSettingsCourtrooms() {
  const t = useTranslations();
  const account = useCourtAccount();
  const seat = useCourtRole();
  const { court } = useCourt();
  const [settings, update] = useCourtAccountSettings();
  const courtrooms = courtroomsFor(account);
  const roles = rolesOf(seat, court);
  const signInRoom = signInCourtroomFor(settings, courtrooms);
  const status = requestStatus(settings, "access");
  return (
    <>
      <SettingsCard
        sectionTitle
        action={<CourtSettingsRequestAction kind="access" />}
        note={<CourtSettingsManagedNote />}
      >
        {/* At the top, as on the advocate's Profile (stakeholder review C1): not about one
            row, it may touch rooms, roles or both. */}
        {status ? <CourtSettingsRequestStatus status={status} className="mb-4" /> : null}
        <SettingsRow
          alignTop
          label={
            courtrooms.length === 1
              ? t("courtSettingsCourtrooms_courtroom")
              : t("courtSettingsCourtrooms_courtrooms")
          }
        >
          <ul className="flex flex-col gap-1">
            {courtrooms.map((room) => (
              <li key={room.name}>{room.name}</li>
            ))}
          </ul>
        </SettingsRow>
        <SettingsRow alignTop label={t("courtSettingsCourtrooms_roles")}>
          {/* Plain text in areas, not chips: chips read as tags to click, and ten of them
              in one pile could not be scanned (owner, 2026-11-25). */}
          <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 border-l border-hairline pl-3 sm:mt-0 sm:border-l-0 sm:pl-0">
            {rolesByArea(roles).map((group) => (
              <React.Fragment key={group.area}>
                <dt className="text-body-compact text-muted-foreground">
                  {t(ROLE_AREA_LABEL[group.area])}
                </dt>
                <dd className="text-body-compact">
                  {group.roles.map((role) => t(STAFF_ROLE_LABEL[role])).join(", ")}
                </dd>
              </React.Fragment>
            ))}
          </dl>
        </SettingsRow>
      </SettingsCard>

      {courtrooms.length > 1 && signInRoom ? (
        <SettingsCard>
          <SettingsControlRow title={t("courtSettingsCourtrooms_courtroomAtSignIn")}>
            <Select
              value={signInRoom.name}
              onValueChange={(name) => {
                update((current) => ({ ...current, signInCourtroom: name }));
                notify.success(t("courtSettingsCourtrooms_signInWillOpenOnName", { name }));
              }}
            >
              <SelectTrigger
                className="w-full sm:w-56"
                aria-label={t("courtSettingsCourtrooms_courtroomAtSignIn")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {courtrooms.map((room) => (
                  <SelectItem key={room.name} value={room.name}>
                    {room.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingsControlRow>
        </SettingsCard>
      ) : null}
    </>
  );
}
