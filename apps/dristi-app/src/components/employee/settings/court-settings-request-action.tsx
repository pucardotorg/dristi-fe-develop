"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
import { Button } from "@/components/ui/button";
import { pendingRequest, type SettingsRequestKind } from "@/lib/employee/court-account-settings";

import { CourtSettingsRequestDialog } from "./court-settings-request-dialog";

/**
 * In the header of a card the court's staff records hold (REG-30, RLE-03): the one way
 * to change it. One request of a kind at a time, so the
 * button goes while one waits.
 */
export function CourtSettingsRequestAction({ kind }: { kind: SettingsRequestKind }) {
  const t = useTranslations();
  const [settings] = useCourtAccountSettings();
  const [requesting, setRequesting] = React.useState(false);
  const waiting = Boolean(pendingRequest(settings, kind));
  return (
    <>
      {waiting ? null : (
        <Button type="button" variant="outline" onClick={() => setRequesting(true)}>
          {t("courtSettingsRequestAction_requestAChange")}
        </Button>
      )}
      <CourtSettingsRequestDialog kind={kind} open={requesting} onOpenChange={setRequesting} />
    </>
  );
}
