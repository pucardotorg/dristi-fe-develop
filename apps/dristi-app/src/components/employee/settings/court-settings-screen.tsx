"use client";

import { SettingsSectionTitleContext } from "@/components/settings/settings-card";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ActivityIcon,
  ArrowUpRightIcon,
  FileTextIcon,
  KeyboardIcon,
  LandmarkIcon,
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

import { useCourt } from "@/components/court/court-provider";
import { useCourtRole } from "@/components/employee/use-court-role";

import { SettingsIntegrations } from "@/components/settings/settings-integrations";
import { PAGE_GUTTER } from "@/components/shell/page-frame";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  COURT_SETTINGS_GROUP_LABEL,
  COURT_SETTINGS_GROUPS,
  COURT_SETTINGS_LINKS,
  courtSettingsSectionFor,
  courtSettingsSections,
  type CourtSettingsLink,
  type CourtSettingsSectionId,
} from "@/lib/employee/court-settings";
import { cn } from "@/lib/utils";

import { CourtSettingsCourtrooms } from "./court-settings-courtrooms";
import { COURT_SETTINGS_HEADING_ID } from "./court-settings-heading";
import { CourtSettingsLoadState } from "./court-settings-load-state";
import { CourtSettingsReport } from "./court-settings-report";
import { CourtSettingsPreferences } from "./court-settings-preferences";
import { CourtSettingsProfile } from "./court-settings-profile";
import { CourtSettingsSecurity } from "./court-settings-security";
import { TemplatesSettingsSection } from "@/components/templates/templates-settings-section";

import { CourtSettingsShortcuts } from "./court-settings-shortcuts";
import { CourtSettingsSignature } from "./court-settings-signature";

const SECTION_ICON: Record<CourtSettingsSectionId, LucideIcon> = {
  profile: UserRoundIcon,
  courtrooms: LandmarkIcon,
  security: ShieldCheckIcon,
  signature: PenLineIcon,
  templates: FileTextIcon,
  preferences: SlidersHorizontalIcon,
  shortcuts: KeyboardIcon,
  report: MessageSquareWarningIcon,
  integrations: ActivityIcon,
};

const LINK_ICON: Record<CourtSettingsLink["id"], LucideIcon> = {
  support: LifeBuoyIcon,
  terms: ScaleIcon,
  privacy: LockKeyholeIcon,
};

const SECTION_BODY: Record<CourtSettingsSectionId, () => React.ReactNode> = {
  profile: () => <CourtSettingsProfile />,
  /* The sections that show the login's own Settings wait for them to load. */
  courtrooms: () => (
    <CourtSettingsLoadState>
      <CourtSettingsCourtrooms />
    </CourtSettingsLoadState>
  ),
  security: () => (
    <CourtSettingsLoadState>
      <CourtSettingsSecurity />
    </CourtSettingsLoadState>
  ),
  signature: () => (
    <CourtSettingsLoadState>
      <CourtSettingsSignature />
    </CourtSettingsLoadState>
  ),
  preferences: () => <CourtSettingsPreferences />,
  templates: () => <TemplatesSettingsSection places={["order", "statement"]} />,
  shortcuts: () => <CourtSettingsShortcuts />,
  report: () => (
    <CourtSettingsLoadState>
      <CourtSettingsReport />
    </CourtSettingsLoadState>
  ),
  // Court staff sign in with a password, so no OTP route (stakeholder review C9).
  integrations: () => <SettingsIntegrations signIn="password" />,
};

/* A menu row, whether it opens a section or another page. */
const MENU_ROW =
  "flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-body-compact font-medium transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50";

/* The phone select's value for a menu item that leaves Settings. */
const LINK_OPTION = "link:";

type CourtSettingsScreenProps = {
  /** `?section=` from the URL, so a link can open one section. */
  initialSection?: string;
};

/**
 * Personal Settings for a court login, reached from the gear at the rail's foot — never
 * a rail tab (owner, 2026-11-20). One section at a time beside a grouped menu, a hairline
 * between them, on the page's own ground (fix list CL1b, D2; the main rail folds).
 * Below `md` the menu becomes a select above the section, so a phone never scrolls
 * sideways.
 */
export function CourtSettingsScreen({ initialSection }: CourtSettingsScreenProps) {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const seat = useCourtRole();
  const { court } = useCourt();
  const sections = courtSettingsSections(seat, court);
  const [requested, setRequested] = React.useState(initialSection);
  const current = courtSettingsSectionFor(requested, sections);
  const currentSection = sections.find((section) => section.id === current) ?? sections[0];

  function open(id: CourtSettingsSectionId) {
    setRequested(id);
    router.replace(`${pathname}?section=${id}`, { scroll: false });
  }

  return (
    <div className={cn("flex min-w-0 flex-1 flex-col gap-6", PAGE_GUTTER)}>
      {/* Hidden: the top bar's breadcrumb already says Settings (owner, 2026-11-28). Kept
          for screen readers, so the page still has its one top-level heading. */}
      <h1 className="sr-only">{t("courtSettingsScreen_settings")}</h1>

      {/* One hairline between the menu and the section and nothing else: the page keeps
          its one ground (fix list CL1b, D2). */}
      <div className="flex min-w-0 flex-col gap-6 md:flex-row md:items-stretch md:gap-8">
        <nav
          aria-label={t("courtSettingsScreen_settings")}
          className="hidden w-60 shrink-0 border-r border-hairline pr-6 md:block"
        >
          <div className="flex flex-col gap-6 md:sticky md:top-(--chrome-sticky-top)">
            {COURT_SETTINGS_GROUPS.map((group) => {
              const inGroup = sections.filter((section) => section.group === group);
              const links = COURT_SETTINGS_LINKS.filter((link) => link.group === group);
              if (inGroup.length === 0 && links.length === 0) return null;
              return (
                <div key={group} className="flex flex-col gap-1">
                  <p className="px-3 pb-1 text-caption font-semibold text-muted-foreground">
                    {t(COURT_SETTINGS_GROUP_LABEL[group])}
                  </p>
                  <ul className="flex flex-col gap-0.5">
                    {inGroup.map((section) => {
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
                            <span className="min-w-0 flex-1">{t(section.label)}</span>
                          </button>
                        </li>
                      );
                    })}
                    {links.map((link) => {
                      const Icon = LINK_ICON[link.id];
                      return (
                        <li key={link.id}>
                          <Link href={link.href} className={cn(MENU_ROW, "text-muted-foreground")}>
                            <Icon aria-hidden className="size-4 shrink-0" />
                            <span className="min-w-0 flex-1">{t(link.label)}</span>
                            <ArrowUpRightIcon aria-hidden className="size-4 shrink-0" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </nav>

        <NativeSelect
          className="w-full md:hidden"
          aria-label={t("courtSettingsScreen_section")}
          value={current}
          onChange={(event) => {
            const { value } = event.target;
            const link = COURT_SETTINGS_LINKS.find((item) => LINK_OPTION + item.id === value);
            if (link) {
              router.push(link.href);
              return;
            }
            const chosen = sections.find((section) => section.id === value);
            if (chosen) open(chosen.id);
          }}
        >
          {COURT_SETTINGS_GROUPS.map((group) => (
            <optgroup key={group} label={t(COURT_SETTINGS_GROUP_LABEL[group])}>
              {sections
                .filter((section) => section.group === group)
                .map((section) => (
                  <NativeSelectOption key={section.id} value={section.id}>
                    {t(section.label)}
                  </NativeSelectOption>
                ))}
              {COURT_SETTINGS_LINKS.filter((link) => link.group === group).map((link) => (
                <NativeSelectOption key={link.id} value={LINK_OPTION + link.id}>
                  {`${t(link.label)} ↗`}
                </NativeSelectOption>
              ))}
            </optgroup>
          ))}
        </NativeSelect>

        <section
          aria-labelledby={COURT_SETTINGS_HEADING_ID}
          className="flex min-w-0 flex-1 flex-col gap-6"
        >
          {/* The name shows in the first card's header, with that card's action (owner,
              2026-11-28); this copy is for screen readers and for focus. */}
          <h2 id={COURT_SETTINGS_HEADING_ID} tabIndex={-1} className="sr-only">
            {t(currentSection.label)}
          </h2>
          <SettingsSectionTitleContext.Provider value={t(currentSection.label)}>
            {SECTION_BODY[current]()}
          </SettingsSectionTitleContext.Provider>
        </section>
      </div>
    </div>
  );
}
