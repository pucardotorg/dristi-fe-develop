"use client";

import * as React from "react";
import { LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
import { Button } from "@/components/ui/button";
import { pendingRequest, type SettingsRequestKind } from "@/lib/employee/court-account-settings";

import { CourtSettingsRequestDialog } from "./court-settings-request-dialog";

/**
 * Beside the heading of a section the court's staff records hold (REG-30, RLE-03): who
 * controls it, and the one way to change it. One request of a kind at a time, so the
 * button goes while one waits.
 */
export function CourtSettingsRequestAction({ kind }: { kind: SettingsRequestKind }) {
  const t = useTranslations();
  const [settings] = useCourtAccountSettings();
  const [requesting, setRequesting] = React.useState(false);
  const waiting = Boolean(pendingRequest(settings, kind));
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="flex items-center gap-1.5 text-body-compact text-muted-foreground">
        <LockIcon aria-hidden className="size-3.5" />
        {t("courtSettingsRequestAction_managedByTheCourt")}
      </span>
      {waiting ? null : (
        <Button type="button" onClick={() => setRequesting(true)}>
          {t("courtSettingsRequestAction_requestAChange")}
        </Button>
      )}
      <CourtSettingsRequestDialog kind={kind} open={requesting} onOpenChange={setRequesting} />
    </div>
  );
}
