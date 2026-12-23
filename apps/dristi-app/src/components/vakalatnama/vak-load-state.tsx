"use client";

import type * as React from "react";
import { UnplugIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { StatusLine } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { reloadVaks, retryVakSave, useVakLoad } from "@/lib/vakalatnama/store";

/**
 * A vakalatnama screen once its records have loaded; until then, where they are. Not
 * connected is a known state, not a failure: neutral, and no Try again (AGENTS.md, Data).
 */
export function VakLoadState({ children }: { children: React.ReactNode }) {
  const t = useTranslations();
  const { load } = useVakLoad();

  if (load === "not-connected") {
    return (
      <StatusLine tone="neutral" icon={UnplugIcon}>
        {t("vakLoadState_vakalatnamasArentConnectedYet")}
      </StatusLine>
    );
  }
  if (load === "ready") return children;
  if (load === "load-failed") {
    return (
      <StatusLine
        tone="error"
        action={
          <Button type="button" variant="outline" onClick={reloadVaks}>
            {t("vakLoadState_tryAgain")}
          </Button>
        }
      >
        {t("vakLoadState_vakalatnamasDidntLoad")}
      </StatusLine>
    );
  }
  return (
    <div className="flex flex-col gap-3" role="status">
      <span className="sr-only">{t("vakLoadState_loading")}</span>
      <Skeleton className="h-20 rounded-xl" />
      <Skeleton className="h-20 rounded-xl" />
    </div>
  );
}

/** The last change was not saved: said above the work until a save goes through. */
export function VakSaveFailed() {
  const t = useTranslations();
  if (!useVakLoad().saveFailed) return null;
  return (
    <StatusLine
      tone="error"
      action={
        <Button type="button" variant="outline" onClick={retryVakSave}>
          {t("vakLoadState_tryAgain")}
        </Button>
      }
    >
      {t("vakLoadState_lastChangeNotSaved")}
    </StatusLine>
  );
}
