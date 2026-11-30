"use client";

import { SettingsSectionTitleContext } from "@/components/settings/settings-card";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ActivityIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  Building2Icon,
  FileTextIcon,
  LifeBuoyIcon,
  LockKeyholeIcon,
  MessageSquareWarningIcon,
  PenLineIcon,
  ScaleIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  UserRoundIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { SettingsIntegrations } from "@/components/settings/settings-integrations";
import { TemplatesSettingsSection } from "@/components/templates/templates-settings-section";
import { PAGE_GROUND, PAGE_GUTTER } from "@/components/shell/page-frame";
import { useProfile } from "@/components/shell/profile";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  ADVOCATE_LINKS,
  ADVOCATE_SECTIONS,
  CLERK_LINKS,
  CLERK_SECTIONS,
  GROUP_LABEL,
  groupsOf,
  LINK_LABEL,
  LITIGANT_LINKS,
  litigantSections,
  SECTION_LABEL,
  settingsSectionFor,
  type CitizenSettingsLinkId,
  type CitizenSettingsSectionId,
} from "@/lib/citizen-settings/settings-sections";
import { cn } from "@/lib/utils";

import { AdvocateSettingsProfile } from "./advocate-settings-profile";
import { CitizenSettingsAccountType } from "./citizen-settings-account-type";
import { CITIZEN_SETTINGS_HEADING_ID } from "./citizen-settings-heading";
import { CitizenSettingsLoadState } from "./citizen-settings-load-state";
import { CitizenSettingsProfileSwitch } from "./citizen-settings-profile-switch";
import { CitizenSettingsReport } from "./citizen-settings-report";
import { CitizenSettingsPreferences } from "./citizen-settings-preferences";
import { CitizenSettingsSecurity } from "./citizen-settings-security";
import { CitizenSettingsSignature } from "./citizen-settings-signature";
import { ClerkSettingsOffice } from "./clerk-settings-office";
import { ClerkSettingsProfile } from "./clerk-settings-profile";
import { LitigantSettingsProfile } from "./litigant-settings-profile";

/** The profile the account is acting as: each has its own Settings. */
export type SettingsProfile = "litigant" | "advocate" | "clerk";

function sectionsOf(profile: SettingsProfile, hasAdvocateProfile: boolean) {
  if (profile === "advocate") return ADVOCATE_SECTIONS;
  if (profile === "clerk") return CLERK_SECTIONS;
  return litigantSections(hasAdvocateProfile);
}

const LINKS = {
  litigant: LITIGANT_LINKS,
  advocate: ADVOCATE_LINKS,
  clerk: CLERK_LINKS,
} as const;

const PROFILE_BODY: Record<SettingsProfile, () => React.ReactNode> = {
  litigant: () => <LitigantSettingsProfile />,
  advocate: () => <AdvocateSettingsProfile />,
  clerk: () => <ClerkSettingsProfile />,
};

const SECTION_ICON: Record<CitizenSettingsSectionId, LucideIcon> = {
  profile: UserRoundIcon,
  "account-type": ArrowLeftRightIcon,
  security: ShieldCheckIcon,
  signature: PenLineIcon,
  preferences: SlidersHorizontalIcon,
  "clerk-office": Building2Icon,
  report: MessageSquareWarningIcon,
  integrations: ActivityIcon,
  templates: FileTextIcon,
};

const LINK_ICON: Record<CitizenSettingsLinkId, LucideIcon> = {
  support: LifeBuoyIcon,
  office: Building2Icon,
  terms: ScaleIcon,
  privacy: LockKeyholeIcon,
};

/* A menu row, whether it opens a section or another page. */
const MENU_ROW =
  "flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-body-compact font-medium transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50";

/* The phone select's value for a menu item that leaves Settings. */
const LINK_OPTION = "link:";

/* A section both profiles have is the same component; Profile and Help differ in what
   they hold. */
const SECTION_BODY: Record<
  CitizenSettingsSectionId,
  (profile: SettingsProfile) => React.ReactNode
> = {
  profile: (profile) => PROFILE_BODY[profile](),
  "account-type": () => <CitizenSettingsAccountType />,
  security: () => <CitizenSettingsSecurity />,
  signature: () => <CitizenSettingsSignature />,
  preferences: () => <CitizenSettingsPreferences />,
  "clerk-office": () => <ClerkSettingsOffice />,
  /* Free legal aid is for a party without a lawyer, not for the lawyer. */
  report: (profile) => <CitizenSettingsReport legalAid={profile === "litigant"} />,
  integrations: () => <SettingsIntegrations />,
  templates: () => <TemplatesSettingsSection places={["additional-details"]} />,
};

type CitizenSettingsScreenProps = {
  profile: SettingsProfile;
  /** `?section=` from the URL, so a link can open one section. */
  initialSection?: string;
};

/**
 * Settings for the profile in use, from the gear at the rail's foot. The court side's
 * layout: one section at a time beside a grouped menu, a hairline between them, on the
 * page's own ground (fix list AL1b, D2; the main rail folds). Below `md` the menu becomes a
 * select above the section, so a phone never scrolls sideways.
 */
export function CitizenSettingsScreen({ profile, initialSection }: CitizenSettingsScreenProps) {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const { advocateProfileAvailable } = useProfile();
  const sections = sectionsOf(profile, advocateProfileAvailable);
  const links = LINKS[profile];
  const groups = groupsOf(sections, links);
  const [requested, setRequested] = React.useState(initialSection);
  const current = settingsSectionFor(requested, sections);

  function open(id: CitizenSettingsSectionId) {
    setRequested(id);
    router.replace(`${pathname}?section=${id}`, { scroll: false });
  }

  return (
    // The citizen shell leaves the `<main>` landmark to each screen.
    <main className={cn("flex min-w-0 flex-1 flex-col gap-6", PAGE_GROUND, PAGE_GUTTER)}>
      {/* Hidden: the top bar's breadcrumb already says Settings (owner, 2026-11-28). Kept
          for screen readers, so the page still has its one top-level heading. */}
      <h1 className="sr-only">{t("citizenSettingsScreen_settings")}</h1>

      {/* One hairline between the menu and the section and nothing else: the page keeps
          its one ground (fix list AL1b, D2). */}
      <div className="flex min-w-0 flex-col gap-6 md:flex-row md:items-stretch md:gap-8">
        {/* The profile picker heads the menu it decides (fix list A7, D4); below `md` it
            heads the select that stands in for the menu. */}
        <div className="flex min-w-0 flex-col md:w-60 md:shrink-0 md:border-r md:border-hairline md:pr-6">
          <div className="flex flex-col gap-4 md:sticky md:top-(--chrome-sticky-top) md:gap-6">
            <CitizenSettingsProfileSwitch />
            <nav aria-label={t("citizenSettingsScreen_settings")} className="hidden md:block">
              <div className="flex flex-col gap-6">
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
                                  MENU_ROW,
                                  isCurrent ? "bg-accent text-foreground" : "text-muted-foreground",
                                )}
                              >
                                <Icon aria-hidden className="size-4 shrink-0" />
                                <span className="min-w-0 flex-1">
                                  {t(SECTION_LABEL[section.id])}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      {links
                        .filter((link) => link.group === group)
                        .map((link) => {
                          const Icon = LINK_ICON[link.id];
                          return (
                            <li key={link.id}>
                              <Link
                                href={link.href}
                                className={cn(MENU_ROW, "text-muted-foreground")}
                              >
                                <Icon aria-hidden className="size-4 shrink-0" />
                                <span className="min-w-0 flex-1">{t(LINK_LABEL[link.id])}</span>
                                <ArrowUpRightIcon aria-hidden className="size-4 shrink-0" />
                              </Link>
                            </li>
                          );
                        })}
                    </ul>
                  </div>
                ))}
              </div>
            </nav>

            <NativeSelect
              className="w-full md:hidden"
              aria-label={t("citizenSettingsScreen_section")}
              value={current}
              onChange={(event) => {
                const { value } = event.target;
                const link = links.find((item) => LINK_OPTION + item.id === value);
                if (link) {
                  router.push(link.href);
                  return;
                }
                const chosen = sections.find((section) => section.id === value);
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
                  {links
                    .filter((link) => link.group === group)
                    .map((link) => (
                      <NativeSelectOption key={link.id} value={LINK_OPTION + link.id}>
                        {`${t(LINK_LABEL[link.id])} ↗`}
                      </NativeSelectOption>
                    ))}
                </optgroup>
              ))}
            </NativeSelect>
          </div>
        </div>

        <section
          aria-labelledby={CITIZEN_SETTINGS_HEADING_ID}
          className="flex min-w-0 flex-1 flex-col gap-6"
        >
          {/* The name shows in the first card's header, with that card's action (owner,
              2026-11-28); this copy is for screen readers and for focus. */}
          <h2 id={CITIZEN_SETTINGS_HEADING_ID} tabIndex={-1} className="sr-only">
            {t(SECTION_LABEL[current])}
          </h2>
          <SettingsSectionTitleContext.Provider value={t(SECTION_LABEL[current])}>
            {/* Integrations reads its own data; every other section shows the account's. */}
            {current === "integrations" ? (
              SECTION_BODY[current](profile)
            ) : (
              <CitizenSettingsLoadState>{SECTION_BODY[current](profile)}</CitizenSettingsLoadState>
            )}
          </SettingsSectionTitleContext.Provider>
        </section>
      </div>
    </main>
  );
}
