"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { useCourt } from "@/components/court/court-provider";
import {
  DepositionShortcutsPanel,
  useDepositionShortcuts,
} from "@/components/employee/deposition-shortcuts-panel";
import {
  OrderShortcutsDialog,
  useOrderShortcuts,
} from "@/components/employee/order-shortcuts-dialog";
import { useCourtRole } from "@/components/employee/use-court-role";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsControlRow } from "@/components/settings/settings-control-row";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { useModifierKey } from "@/hooks/use-modifier-key";
import { seatWritesOrders } from "@/lib/employee/court-settings";

/**
 * Text shortcuts are personal and reach every device (SHC-05–07). They are managed here
 * as well as from the order and the statement, where Insert puts one in; here there is
 * nothing to insert into, so the panels list, add, change and remove only.
 *
 * The keyboard list names only keys that are built.
 */
export function CourtSettingsShortcuts() {
  const t = useTranslations();
  const seat = useCourtRole();
  const { court } = useCourt();
  const orderShortcuts = useOrderShortcuts();
  const statementShortcuts = useDepositionShortcuts();
  const [orderOpen, setOrderOpen] = React.useState(false);
  const [statementOpen, setStatementOpen] = React.useState(false);
  const modifier = useModifierKey();
  const alt = modifier === "⌘" ? "⌥" : "Alt";

  const countOf = (count: number) =>
    count === 1
      ? t("courtSettingsShortcuts_oneShortcut")
      : t("courtSettingsShortcuts_countShortcuts", { count: String(count) });

  return (
    <>
      {seatWritesOrders(seat, court) ? (
        <SettingsCard title={t("courtSettingsShortcuts_textShortcuts")}>
          <SettingsControlRow
            title={t("courtSettingsShortcuts_inOrders")}
            description={countOf(orderShortcuts.length)}
          >
            <Button type="button" variant="outline" onClick={() => setOrderOpen(true)}>
              {t("courtSettingsShortcuts_manage")}
            </Button>
          </SettingsControlRow>
          <SettingsControlRow
            title={t("courtSettingsShortcuts_inRecordedStatements")}
            description={countOf(statementShortcuts.length)}
          >
            <Button type="button" variant="outline" onClick={() => setStatementOpen(true)}>
              {t("courtSettingsShortcuts_manage")}
            </Button>
          </SettingsControlRow>
        </SettingsCard>
      ) : null}

      <SettingsCard title={t("courtSettingsShortcuts_keyboardShortcuts")}>
        <SettingsControlRow title={t("courtSettingsShortcuts_search")}>
          <KbdGroup>
            <Kbd>{modifier}</Kbd>
            <Kbd>K</Kbd>
          </KbdGroup>
        </SettingsControlRow>
        <SettingsControlRow title={t("courtSettingsShortcuts_foldTheRail")}>
          <KbdGroup>
            <Kbd>{modifier}</Kbd>
            <Kbd>B</Kbd>
          </KbdGroup>
        </SettingsControlRow>
        <SettingsControlRow
          title={t("courtSettingsShortcuts_backToToday")}
          description={t("courtSettingsShortcuts_onTheCauseList")}
        >
          <Kbd>T</Kbd>
        </SettingsControlRow>
        <SettingsControlRow
          title={t("courtSettingsShortcuts_listTextShortcuts")}
          description={t("courtSettingsShortcuts_inAnOrder")}
        >
          <Kbd>/</Kbd>
        </SettingsControlRow>
        <SettingsControlRow
          title={t("courtSettingsShortcuts_moveAColumn")}
          description={t("courtSettingsShortcuts_fromACauseListColumnHeading")}
        >
          <KbdGroup>
            <Kbd>{alt}</Kbd>
            <Kbd>←</Kbd>
            <Kbd>→</Kbd>
          </KbdGroup>
        </SettingsControlRow>
      </SettingsCard>

      <OrderShortcutsDialog open={orderOpen} onOpenChange={setOrderOpen} />
      <Dialog open={statementOpen} onOpenChange={setStatementOpen}>
        {/* The evidence view's window, without Insert. */}
        <DialogContent className="flex max-h-[90svh] flex-col gap-6 overflow-y-auto sm:max-w-3xl md:max-w-5xl md:overflow-hidden">
          <DialogHeader>
            <DialogTitle>{t("courtSettingsShortcuts_shortcutsInRecordedStatements")}</DialogTitle>
            <DialogDescription>
              {t("courtSettingsShortcuts_typeSlashInAStatementTo")}
            </DialogDescription>
          </DialogHeader>
          <DepositionShortcutsPanel kind="deposition" />
        </DialogContent>
      </Dialog>
    </>
  );
}
