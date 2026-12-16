"use client";

import { ChevronDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useProfile } from "@/components/shell/profile";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { MessageKey } from "@/i18n/messages";

type SwitchableProfile = "litigant" | "advocate";

const PROFILES: readonly SwitchableProfile[] = ["litigant", "advocate"];

const PROFILE_LABEL: Record<SwitchableProfile, MessageKey> = {
  litigant: "citizenSettingsProfileSwitch_litigantProfile",
  advocate: "citizenSettingsProfileSwitch_advocateProfile",
};

const PROFILE_MARK: Record<SwitchableProfile, MessageKey> = {
  litigant: "citizenSettingsProfileSwitch_l",
  advocate: "citizenSettingsProfileSwitch_a",
};

function ProfileMark({ profile }: { profile: SwitchableProfile }) {
  const t = useTranslations();
  return (
    <span
      aria-hidden
      className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-caption font-semibold text-foreground"
    >
      {t(PROFILE_MARK[profile])}
    </span>
  );
}

/**
 * The account's two profiles, as a picker at the top of the Settings menu (fix list A7,
 * D4): the menu below it belongs to the profile picked, so switching reads as choosing
 * whose Settings these are. It keeps the person on Settings, now the other profile's.
 * Only an account holding both profiles has it; the demo clerk is someone else, not a
 * profile of this account.
 */
export function CitizenSettingsProfileSwitch() {
  const t = useTranslations();
  const { profileRole, advocateProfileAvailable, setProfileRole } = useProfile();
  if (!advocateProfileAvailable || profileRole === "clerk") return null;
  const label = t(PROFILE_LABEL[profileRole]);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full justify-start gap-2 px-3"
          aria-label={t("citizenSettingsProfileSwitch_trigger", { profile: label })}
        >
          <ProfileMark profile={profileRole} />
          <span className="min-w-0 flex-1 truncate text-left text-body-compact">{label}</span>
          <ChevronDownIcon aria-hidden className="size-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>{t("citizenSettingsProfileSwitch_switchProfile")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={profileRole}
          onValueChange={(value) => {
            const next = PROFILES.find((profile) => profile === value);
            if (next) setProfileRole(next);
          }}
        >
          {PROFILES.map((profile) => (
            <DropdownMenuRadioItem key={profile} value={profile}>
              <ProfileMark profile={profile} />
              {t(PROFILE_LABEL[profile])}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
