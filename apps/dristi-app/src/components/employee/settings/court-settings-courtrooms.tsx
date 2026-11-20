"use client";

import { useTranslations } from "next-intl";

import { useCourt } from "@/components/court/court-provider";
import { useCourtAccount } from "@/components/employee/use-court-account";
import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
import { useCourtRole } from "@/components/employee/use-court-role";
import { notify } from "@/components/feedback";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsControlRow } from "@/components/settings/settings-control-row";
import { SettingsRow } from "@/components/settings/settings-row";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { requestStatus, signInCourtroomFor } from "@/lib/employee/court-account-settings";
import { STAFF_ROLE_LABEL } from "@/lib/employee/court-settings";
import { rolesOf } from "@/lib/employee/seat-roles";
import { courtroomsFor } from "@/lib/employee/sign-in";

import { CourtSettingsRequestStatus } from "./court-settings-request-status";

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
      <SettingsCard>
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
          <ul className="flex flex-wrap gap-1.5 pt-0.5">
            {roles.map((role) => (
              <li key={role}>
                <Badge variant="secondary">{t(STAFF_ROLE_LABEL[role])}</Badge>
              </li>
            ))}
          </ul>
        </SettingsRow>
        {/* Not about one row: it may touch rooms, roles or both. */}
        {status ? (
          <div className="pt-4">
            <CourtSettingsRequestStatus status={status} />
          </div>
        ) : null}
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
