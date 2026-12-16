"use client";

import type * as React from "react";
import { UnplugIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { StatusLine } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { useCitizenSettingsLoad } from "./use-citizen-account-settings";

/**
 * A Settings section once the account's Settings have loaded; until then, where they
 * are. Not connected is a known state, not a failure: neutral, and no Try again, since
 * asking again gets the same answer (AGENTS.md, Data).
 */
export function CitizenSettingsLoadState({ children }: { children: React.ReactNode }) {
  const t = useTranslations();
  const { load, saveFailed, reload, retrySave } = useCitizenSettingsLoad();

  if (load === "loading") {
    return (
      <div className="flex flex-col gap-6" aria-hidden>
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
    );
  }
  if (load === "not-connected") {
    return (
      <StatusLine tone="neutral" icon={UnplugIcon}>
        {t("citizenSettingsLoadState_settingsArentConnectedYet")}
      </StatusLine>
    );
  }
  if (load === "load-failed") {
    return (
      <StatusLine
        tone="error"
        action={
          <Button variant="outline" onClick={reload}>
            {t("citizenSettingsLoadState_tryAgain")}
          </Button>
        }
      >
        {t("citizenSettingsLoadState_settingsDidntLoad")}
      </StatusLine>
    );
  }
  return (
    <>
      {saveFailed ? (
        <StatusLine
          tone="error"
          action={
            <Button variant="outline" onClick={retrySave}>
              {t("citizenSettingsLoadState_tryAgain")}
            </Button>
          }
        >
          {t("citizenSettingsLoadState_lastChangeNotSaved")}
        </StatusLine>
      ) : null}
      {children}
    </>
  );
}
