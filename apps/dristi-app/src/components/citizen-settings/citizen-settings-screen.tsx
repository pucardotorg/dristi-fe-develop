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
  ChevronLeftIcon,
  ChevronRightIcon,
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
import { NARROW_ARRIVAL } from "@/components/chrome/motion";
import { Button } from "@/components/ui/button";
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
import { withOrigin } from "@/lib/nav/origin";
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
 * page's own ground (fix list AL1b, D2; the main rail folds). When the page is too narrow
 * for both (a phone, or a tablet with the main rail open) it shows the menu first, as a
 * phone's settings do: a section opens on its own with a way back (stakeholder review
 * A13/A14, 9 Dec 2026). It goes by the page's width, not the screen's, so an open rail
 * counts.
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
  /* Narrow: a section was opened, so it shows instead of the menu. Wide: both, always. */
  const opened = requested !== undefined;
  /* The menu has been come back to, so it arrives from the left (not on first load). */
  const [cameBack, setCameBack] = React.useState(false);

  function open(id: CitizenSettingsSectionId) {
    setRequested(id);
    router.replace(`${pathname}?section=${id}`, { scroll: false });
  }

  /* This exact view, for a link that leaves Settings to record as the way back. Built from
     the state the screen already holds, so it needs no read of the address bar. */
  const here = requested ? `${pathname}?section=${requested}` : pathname;

  function backToMenu() {
    setCameBack(true);
    setRequested(undefined);
    router.replace(pathname, { scroll: false });
  }

  return (
    // The citizen shell leaves the `<main>` landmark to each screen.
    <main className={cn("@container flex min-w-0 flex-1 flex-col gap-6", PAGE_GROUND, PAGE_GUTTER)}>
      {/* Hidden: the top bar's breadcrumb already says Settings (owner, 2026-11-28). Kept
          for screen readers, so the page still has its one top-level heading. */}
      <h1 className="sr-only">{t("citizenSettingsScreen_settings")}</h1>

      {/* One hairline between the menu and the section and nothing else: the page keeps
          its one ground (fix list AL1b, D2). */}
      <div className="flex min-w-0 flex-col gap-6 @4xl:flex-row @4xl:items-stretch @4xl:gap-8">
        {/* The profile picker heads the menu it decides (fix list A7, D4). */}
        <div
          className={cn(
            "min-w-0 flex-col @4xl:flex @4xl:w-60 @4xl:shrink-0 @4xl:border-r @4xl:border-hairline @4xl:pr-6",
            opened ? "hidden" : "flex",
            // Narrow only: the menu comes back in from the left, the way it was left.
            cameBack && NARROW_ARRIVAL.back,
          )}
        >
          <div className="flex flex-col gap-4 @4xl:sticky @4xl:top-(--chrome-sticky-top) @4xl:gap-6">
            <CitizenSettingsProfileSwitch />
            <nav aria-label={t("citizenSettingsScreen_settings")}>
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
                          // Narrow, the menu is the page: nothing is open yet, so nothing is lit.
                          const isCurrent = section.id === current;
                          return (
                            <li key={section.id}>
                              <button
                                type="button"
                                aria-current={isCurrent && opened ? "page" : undefined}
                                onClick={() => open(section.id)}
                                className={cn(
                                  MENU_ROW,
                                  isCurrent
                                    ? opened
                                      ? "bg-accent text-foreground"
                                      : "text-muted-foreground @4xl:bg-accent @4xl:text-foreground"
                                    : "text-muted-foreground",
                                )}
                              >
                                <Icon aria-hidden className="size-4 shrink-0" />
                                <span className="min-w-0 flex-1">
                                  {t(SECTION_LABEL[section.id])}
                                </span>
                                <ChevronRightIcon
                                  aria-hidden
                                  className="size-4 shrink-0 @4xl:hidden"
                                />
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
                                /* Office & access opens People inside the app: it records
                                   this view, so People's breadcrumb reads Settings › People
                                   and leads back here (owner, 9 Dec 2026). The help pages
                                   are left as they were. */
                                href={
                                  link.id === "office" ? withOrigin(link.href, here) : link.href
                                }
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
          </div>
        </div>

        <section
          aria-labelledby={CITIZEN_SETTINGS_HEADING_ID}
          className={cn(
            "min-w-0 flex-1 flex-col gap-6 @4xl:flex",
            opened ? "flex" : "hidden",
            // Narrow only: a section opened from the menu rises in, as a record opened from
            // a list does across the product (owner, 9 Dec 2026). Showing it restarts it.
            NARROW_ARRIVAL.next,
          )}
        >
          {/* Narrow only: back to the menu the section was opened from. */}
          <Button
            type="button"
            variant="ghost"
            className="-ml-3 self-start @4xl:hidden"
            onClick={backToMenu}
          >
            <ChevronLeftIcon data-icon="inline-start" aria-hidden />
            {t("citizenSettingsScreen_settings")}
          </Button>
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
