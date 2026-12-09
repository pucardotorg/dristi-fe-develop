"use client";

import { SettingsSectionTitleContext } from "@/components/settings/settings-card";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ActivityIcon,
  ArrowUpRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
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
import { NARROW_ARRIVAL } from "@/components/chrome/motion";
import { Button } from "@/components/ui/button";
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

type CourtSettingsScreenProps = {
  /** `?section=` from the URL, so a link can open one section. */
  initialSection?: string;
};

/**
 * Personal Settings for a court login, reached from the gear at the rail's foot — never
 * a rail tab (owner, 2026-11-20). One section at a time beside a grouped menu, a hairline
 * between them, on the page's own ground (fix list CL1b, D2; the main rail folds). When
 * the page is too narrow for both (a phone, or a tablet with the main rail open) it shows
 * the menu first, as a phone's settings do: a section opens on its own with a way back
 * (stakeholder review C11, 9 Dec 2026). It goes by the page's width, not the screen's.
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
  /* Narrow: a section was opened, so it shows instead of the menu. Wide: both, always. */
  const opened = requested !== undefined;
  /* The menu has been come back to, so it arrives from the left (not on first load). */
  const [cameBack, setCameBack] = React.useState(false);

  function open(id: CourtSettingsSectionId) {
    setRequested(id);
    router.replace(`${pathname}?section=${id}`, { scroll: false });
  }

  function backToMenu() {
    setCameBack(true);
    setRequested(undefined);
    router.replace(pathname, { scroll: false });
  }

  return (
    <div className={cn("@container flex min-w-0 flex-1 flex-col gap-6", PAGE_GUTTER)}>
      {/* Hidden: the top bar's breadcrumb already says Settings (owner, 2026-11-28). Kept
          for screen readers, so the page still has its one top-level heading. */}
      <h1 className="sr-only">{t("courtSettingsScreen_settings")}</h1>

      {/* One hairline between the menu and the section and nothing else: the page keeps
          its one ground (fix list CL1b, D2). */}
      <div className="flex min-w-0 flex-col gap-6 @4xl:flex-row @4xl:items-stretch @4xl:gap-8">
        <nav
          aria-label={t("courtSettingsScreen_settings")}
          className={cn(
            "@4xl:block @4xl:w-60 @4xl:shrink-0 @4xl:border-r @4xl:border-hairline @4xl:pr-6",
            opened ? "hidden" : "block",
            // Narrow only: the menu comes back in from the left, the way it was left.
            cameBack && NARROW_ARRIVAL.back,
          )}
        >
          <div className="flex flex-col gap-6 @4xl:sticky @4xl:top-(--chrome-sticky-top)">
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
                            <span className="min-w-0 flex-1">{t(section.label)}</span>
                            <ChevronRightIcon aria-hidden className="size-4 shrink-0 @4xl:hidden" />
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

        <section
          aria-labelledby={COURT_SETTINGS_HEADING_ID}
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
            {t("courtSettingsScreen_settings")}
          </Button>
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
