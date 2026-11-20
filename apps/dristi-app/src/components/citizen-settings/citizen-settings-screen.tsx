"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRightIcon,
  BadgeCheckIcon,
  Building2Icon,
  FileTextIcon,
  LifeBuoyIcon,
  PenLineIcon,
  ScaleIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  UserRoundIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { PAGE_GUTTER, PAGE_TITLE } from "@/components/shell/page-frame";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  ADVOCATE_SECTIONS,
  CLERK_SECTIONS,
  GROUP_LABEL,
  groupsOf,
  LITIGANT_SECTIONS,
  SECTION_LABEL,
  settingsSectionFor,
  type CitizenSettingsSectionId,
} from "@/lib/citizen-settings/settings-sections";
import { cn } from "@/lib/utils";

import { AdvocateSettingsCredentials } from "./advocate-settings-credentials";
import { AdvocateSettingsCredentialsAction } from "./advocate-settings-credentials-action";
import { AdvocateSettingsFiling } from "./advocate-settings-filing";
import { AdvocateSettingsOffice } from "./advocate-settings-office";
import { AdvocateSettingsProfile } from "./advocate-settings-profile";
import { AdvocateSettingsProfiles } from "./advocate-settings-profiles";
import { AdvocateSettingsProfilesAction } from "./advocate-settings-profiles-action";
import { CitizenSettingsAccountType } from "./citizen-settings-account-type";
import { CitizenSettingsAccountTypeAction } from "./citizen-settings-account-type-action";
import { CITIZEN_SETTINGS_HEADING_ID } from "./citizen-settings-heading";
import { CitizenSettingsHelp } from "./citizen-settings-help";
import { CitizenSettingsHelpAction } from "./citizen-settings-help-action";
import { CitizenSettingsLegal } from "./citizen-settings-legal";
import { CitizenSettingsPreferences } from "./citizen-settings-preferences";
import { CitizenSettingsSecurity } from "./citizen-settings-security";
import { CitizenSettingsSecurityAction } from "./citizen-settings-security-action";
import { CitizenSettingsSignature } from "./citizen-settings-signature";
import { CitizenSettingsSignatureAction } from "./citizen-settings-signature-action";
import { ClerkSettingsOffice } from "./clerk-settings-office";
import { ClerkSettingsProfile } from "./clerk-settings-profile";
import { LitigantSettingsProfile } from "./litigant-settings-profile";

/** The profile the account is acting as: each has its own Settings. */
export type SettingsProfile = "litigant" | "advocate" | "clerk";

const SECTIONS = {
  litigant: LITIGANT_SECTIONS,
  advocate: ADVOCATE_SECTIONS,
  clerk: CLERK_SECTIONS,
} as const;

const PROFILE_BODY: Record<SettingsProfile, () => React.ReactNode> = {
  litigant: () => <LitigantSettingsProfile />,
  advocate: () => <AdvocateSettingsProfile />,
  clerk: () => <ClerkSettingsProfile />,
};

const SECTION_ICON: Record<CitizenSettingsSectionId, LucideIcon> = {
  profile: UserRoundIcon,
  "account-type": ArrowLeftRightIcon,
  credentials: BadgeCheckIcon,
  profiles: ArrowLeftRightIcon,
  security: ShieldCheckIcon,
  signature: PenLineIcon,
  preferences: SlidersHorizontalIcon,
  office: Building2Icon,
  "clerk-office": Building2Icon,
  filing: FileTextIcon,
  help: LifeBuoyIcon,
  legal: ScaleIcon,
};

/* A section both profiles have is the same component; Profile and Help differ in what
   they hold. */
const SECTION_BODY: Record<
  CitizenSettingsSectionId,
  (profile: SettingsProfile) => React.ReactNode
> = {
  profile: (profile) => PROFILE_BODY[profile](),
  "account-type": () => <CitizenSettingsAccountType />,
  credentials: () => <AdvocateSettingsCredentials />,
  profiles: () => <AdvocateSettingsProfiles />,
  security: () => <CitizenSettingsSecurity />,
  signature: () => <CitizenSettingsSignature />,
  preferences: () => <CitizenSettingsPreferences />,
  office: () => <AdvocateSettingsOffice />,
  "clerk-office": () => <ClerkSettingsOffice />,
  filing: () => <AdvocateSettingsFiling />,
  /* Free legal aid is for a party without a lawyer, not for the lawyer. */
  help: (profile) => <CitizenSettingsHelp legalAid={profile === "litigant"} />,
  legal: () => <CitizenSettingsLegal />,
};

/* What acts on a whole section sits level with its heading. Profile has none: each
   detail changes on its own row. */
const SECTION_ACTION: Partial<Record<CitizenSettingsSectionId, () => React.ReactNode>> = {
  "account-type": () => <CitizenSettingsAccountTypeAction />,
  credentials: () => <AdvocateSettingsCredentialsAction />,
  profiles: () => <AdvocateSettingsProfilesAction />,
  security: () => <CitizenSettingsSecurityAction />,
  signature: () => <CitizenSettingsSignatureAction />,
  help: () => <CitizenSettingsHelpAction />,
};

type CitizenSettingsScreenProps = {
  profile: SettingsProfile;
  /** `?section=` from the URL, so a link can open one section. */
  initialSection?: string;
};

/**
 * Settings for the profile in use, from the gear at the rail's foot. The court side's
 * layout (the Settings design's round 1): a grouped menu beside the page, one section at
 * a time. Below `md` the menu becomes a select above the section, so a phone never
 * scrolls sideways.
 */
export function CitizenSettingsScreen({ profile, initialSection }: CitizenSettingsScreenProps) {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const sections = SECTIONS[profile];
  const groups = groupsOf(sections);
  const [requested, setRequested] = React.useState(initialSection);
  const current = settingsSectionFor(requested, sections);

  function open(id: CitizenSettingsSectionId) {
    setRequested(id);
    router.replace(`${pathname}?section=${id}`, { scroll: false });
  }

  return (
    // The citizen shell leaves the `<main>` landmark to each screen.
    <main className={cn("flex min-w-0 flex-1 flex-col gap-6", PAGE_GUTTER)}>
      {/* No subtitle: the name is in the rail and the details are in Profile. */}
      <h1 className={PAGE_TITLE}>{t("citizenSettingsScreen_settings")}</h1>

      <div className="flex min-w-0 flex-col gap-6 md:flex-row md:items-start md:gap-8">
        <nav
          aria-label={t("citizenSettingsScreen_settings")}
          className="hidden w-60 shrink-0 flex-col gap-6 md:sticky md:top-(--chrome-sticky-top) md:flex"
        >
          {groups.map((group) => (
            <div key={group} className="flex flex-col gap-1">
              <p className="px-3 pb-1 text-caption font-semibold text-muted-foreground">
                {t(GROUP_LABEL[group])}
              </p>
              <ul className="flex flex-col gap-0.5">
                {sections
                  .filter((section) => section.group === group)
                  .map((section) => {
                    const Icon = SECTION_ICON[section.id];
                    const isCurrent = section.id === current;
                    return (
                      <li key={section.id}>
                        <button
                          type="button"
                          aria-current={isCurrent ? "page" : undefined}
                          onClick={() => open(section.id)}
                          className={cn(
                            "flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-body-compact font-medium transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
                            isCurrent ? "bg-accent text-foreground" : "text-muted-foreground",
                          )}
                        >
                          <Icon aria-hidden className="size-4 shrink-0" />
                          <span className="min-w-0 flex-1">{t(SECTION_LABEL[section.id])}</span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </nav>

        <NativeSelect
          className="w-full md:hidden"
          aria-label={t("citizenSettingsScreen_section")}
          value={current}
          onChange={(event) => {
            const chosen = sections.find((section) => section.id === event.target.value);
            if (chosen) open(chosen.id);
          }}
        >
          {groups.map((group) => (
            <optgroup key={group} label={t(GROUP_LABEL[group])}>
              {sections
                .filter((section) => section.group === group)
                .map((section) => (
                  <NativeSelectOption key={section.id} value={section.id}>
                    {t(SECTION_LABEL[section.id])}
                  </NativeSelectOption>
                ))}
            </optgroup>
          ))}
        </NativeSelect>

        <section
          aria-labelledby={CITIZEN_SETTINGS_HEADING_ID}
          className="flex min-w-0 max-w-3xl flex-1 flex-col gap-6"
        >
          <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <h2
              id={CITIZEN_SETTINGS_HEADING_ID}
              tabIndex={-1}
              className="text-title-s font-semibold outline-none"
            >
              {t(SECTION_LABEL[current])}
            </h2>
            {SECTION_ACTION[current]?.()}
          </div>
          {SECTION_BODY[current](profile)}
        </section>
      </div>
    </main>
  );
}
