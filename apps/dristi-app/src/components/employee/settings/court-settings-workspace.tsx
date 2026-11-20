"use client";

import { useTranslations } from "next-intl";

import { useCourt } from "@/components/court/court-provider";
import { CauseListColumnsMenu } from "@/components/employee/cause-list-columns-menu";
import { RailTabsMenu } from "@/components/employee/rail-tabs-menu";
import { useCauseListColumns } from "@/components/employee/use-cause-list-columns";
import { useCourtRole } from "@/components/employee/use-court-role";
import { useReaderPostsNextHearing } from "@/components/employee/use-next-hearing-entry";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsControlRow } from "@/components/settings/settings-control-row";
import { seatWorksCauseList } from "@/lib/employee/court-settings";

/**
 * How this seat's screens are laid out, kept in this browser. The cause-list columns are
 * the same choice the cause list's own Edit columns makes (CLS-04), for the same seat.
 */
export function CourtSettingsWorkspace() {
  const t = useTranslations();
  const seat = useCourtRole();
  const { court } = useCourt();
  const columnState = useCauseListColumns(seat, useReaderPostsNextHearing(), court);
  const { visible, order } = columnState.columns;
  return (
    <SettingsCard>
      {seatWorksCauseList(seat, court) ? (
        <SettingsControlRow
          title={t("courtSettingsWorkspace_causeListColumns")}
          description={t("courtSettingsWorkspace_shownOfTotal", {
            shown: String(visible.length),
            total: String(order.length),
          })}
        >
          <CauseListColumnsMenu state={columnState} />
        </SettingsControlRow>
      ) : null}
      <SettingsControlRow title={t("courtSettingsWorkspace_tabsInTheRail")}>
        <RailTabsMenu size="default" className="w-full sm:w-56" />
      </SettingsControlRow>
    </SettingsCard>
  );
}
