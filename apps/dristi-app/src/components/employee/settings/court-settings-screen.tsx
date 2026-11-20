"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  KeyboardIcon,
  LandmarkIcon,
  LifeBuoyIcon,
  PanelsTopLeftIcon,
  PenLineIcon,
  ScaleIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  UserRoundIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { useCourt } from "@/components/court/court-provider";
import { useCourtProfile } from "@/components/employee/use-court-account-settings";
import { useCourtRole } from "@/components/employee/use-court-role";
import { PAGE_GUTTER, PAGE_SUBTITLE, PAGE_TITLE } from "@/components/shell/page-frame";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  COURT_SETTINGS_GROUP_LABEL,
  COURT_SETTINGS_GROUPS,
  courtSettingsSectionFor,
  courtSettingsSections,
  type CourtSettingsSectionId,
} from "@/lib/employee/court-settings";
import { cn } from "@/lib/utils";

import { CourtSettingsCourtrooms } from "./court-settings-courtrooms";
import { COURT_SETTINGS_HEADING_ID } from "./court-settings-heading";
import { CourtSettingsHelp } from "./court-settings-help";
import { CourtSettingsHelpAction } from "./court-settings-help-action";
import { CourtSettingsLegal } from "./court-settings-legal";
import { CourtSettingsPreferences } from "./court-settings-preferences";
import { CourtSettingsProfile } from "./court-settings-profile";
import { CourtSettingsRequestAction } from "./court-settings-request-action";
import { CourtSettingsSecurity } from "./court-settings-security";
import { CourtSettingsSecurityAction } from "./court-settings-security-action";
import { CourtSettingsShortcuts } from "./court-settings-shortcuts";
import { CourtSettingsSignature } from "./court-settings-signature";
import { CourtSettingsSignatureAction } from "./court-settings-signature-action";
import { CourtSettingsWorkspace } from "./court-settings-workspace";

const SECTION_ICON: Record<CourtSettingsSectionId, LucideIcon> = {
  profile: UserRoundIcon,
  courtrooms: LandmarkIcon,
  security: ShieldCheckIcon,
  signature: PenLineIcon,
  preferences: SlidersHorizontalIcon,
  shortcuts: KeyboardIcon,
  workspace: PanelsTopLeftIcon,
  help: LifeBuoyIcon,
  legal: ScaleIcon,
};

const SECTION_BODY: Record<CourtSettingsSectionId, () => React.ReactNode> = {
  profile: () => <CourtSettingsProfile />,
  courtrooms: () => <CourtSettingsCourtrooms />,
  security: () => <CourtSettingsSecurity />,
  signature: () => <CourtSettingsSignature />,
  preferences: () => <CourtSettingsPreferences />,
  shortcuts: () => <CourtSettingsShortcuts />,
  workspace: () => <CourtSettingsWorkspace />,
  help: () => <CourtSettingsHelp />,
  legal: () => <CourtSettingsLegal />,
};

/* What acts on a whole section sits level with its heading. */
const SECTION_ACTION: Partial<Record<CourtSettingsSectionId, () => React.ReactNode>> = {
  profile: () => <CourtSettingsRequestAction kind="profile" />,
  courtrooms: () => <CourtSettingsRequestAction kind="access" />,
  security: () => <CourtSettingsSecurityAction />,
  signature: () => <CourtSettingsSignatureAction />,
  help: () => <CourtSettingsHelpAction />,
};

type CourtSettingsScreenProps = {
  /** `?section=` from the URL, so a link can open one section. */
  initialSection?: string;
};

/**
 * Personal Settings for a court login, reached from the gear at the rail's foot — never
 * a rail tab (owner, 2026-11-20). A grouped menu beside the page, one section at a
 * time (the Settings design's round 1). Below `md` the menu becomes a select above the
 * section, so a phone never scrolls sideways.
 */
export function CourtSettingsScreen({ initialSection }: CourtSettingsScreenProps) {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const seat = useCourtRole();
  const { court } = useCourt();
  const profile = useCourtProfile();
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
      <header className="flex flex-col gap-1">
        <h1 className={PAGE_TITLE}>{t("courtSettingsScreen_settings")}</h1>
        <p className={PAGE_SUBTITLE}>
          {t("courtSettingsScreen_nameDesignation", {
            name: profile.name,
            designation: profile.designation,
          })}
        </p>
      </header>

      <div className="flex min-w-0 flex-col gap-6 md:flex-row md:items-start md:gap-8">
        <nav
          aria-label={t("courtSettingsScreen_settings")}
          className="hidden w-60 shrink-0 flex-col gap-6 md:sticky md:top-(--chrome-sticky-top) md:flex"
        >
          {COURT_SETTINGS_GROUPS.map((group) => {
            const inGroup = sections.filter((section) => section.group === group);
            if (inGroup.length === 0) return null;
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
                            "flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-body-compact font-medium transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
                            isCurrent ? "bg-accent text-foreground" : "text-muted-foreground",
                          )}
                        >
                          <Icon aria-hidden className="size-4 shrink-0" />
                          <span className="min-w-0 flex-1">{t(section.label)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        <NativeSelect
          className="w-full md:hidden"
          aria-label={t("courtSettingsScreen_section")}
          value={current}
          onChange={(event) => {
            const chosen = sections.find((section) => section.id === event.target.value);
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
            </optgroup>
          ))}
        </NativeSelect>

        <section
          aria-labelledby={COURT_SETTINGS_HEADING_ID}
          className="flex min-w-0 max-w-3xl flex-1 flex-col gap-6"
        >
          <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <h2
              id={COURT_SETTINGS_HEADING_ID}
              tabIndex={-1}
              className="text-title-s font-semibold outline-none"
            >
              {t(currentSection.label)}
            </h2>
            {SECTION_ACTION[current]?.()}
          </div>
          {SECTION_BODY[current]()}
        </section>
      </div>
    </div>
  );
}
