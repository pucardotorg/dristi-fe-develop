"use client";

import { FileSearchIcon, PlugZapIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { CaseWorkbench } from "@/components/employee/scrutiny/case-workbench";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { useScrutinyCase } from "@/lib/employee/scrutiny/use-scrutiny-case";
import type { AiMode } from "@/lib/court/profiles";
import type { Ball } from "@/lib/employee/scrutiny/types";

type ScrutinyCaseScreenProps = {
  /** The route id: the case id against the backend, the filing's `no` in the sandbox. */
  caseId: string;
  ai: AiMode;
  /** The queue tab this case was opened from. Absent when navigating directly. */
  ball?: Ball;
};

/**
 * The scrutiny workbench for one filing, with its own loading, error, not-found and
 * "not connected yet" states — the detail is read through the repository
 * (`useScrutinyCase`), so the same screen serves the sandbox showcase and the backend.
 */
export function ScrutinyCaseScreen({ caseId, ai, ball }: ScrutinyCaseScreenProps) {
  const { caseData, status, reload } = useScrutinyCase(caseId);

  if (status === "ready" && caseData)
    return <CaseWorkbench caseData={caseData} ai={ai} ball={ball} />;

  // `ready` here would mean ready-without-a-case, which the hook never yields; treat it as
  // still loading rather than widen the message's states.
  const messageStatus = status === "ready" ? "loading" : status;
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-16">
      <CaseMessage status={messageStatus} onRetry={reload} />
    </main>
  );
}

function CaseMessage({
  status,
  onRetry,
}: {
  status: "loading" | "not-found" | "error" | "not-connected";
  onRetry: () => void;
}) {
  const t = useTranslations();

  if (status === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center justify-center gap-3 py-12 text-body text-muted-foreground"
      >
        <Spinner />
        {t("scrutinyCaseScreen_loadingTheFiling")}
      </div>
    );
  }

  const icon =
    status === "error" ? (
      <TriangleAlertIcon aria-hidden />
    ) : status === "not-found" ? (
      <FileSearchIcon aria-hidden />
    ) : (
      <PlugZapIcon aria-hidden />
    );

  const title =
    status === "error"
      ? t("scrutinyCaseScreen_couldNotLoadTheFiling")
      : status === "not-found"
        ? t("scrutinyCaseScreen_filingNotFound")
        : t("scrutinyCaseScreen_notConnectedYet");

  const description =
    status === "error"
      ? t("scrutinyCaseScreen_somethingWentWrongTryAgain")
      : status === "not-found"
        ? t("scrutinyCaseScreen_thatFilingCouldNotBeFound")
        : t("scrutinyCaseScreen_theFilingIsNotConnected");

  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">{icon}</EmptyMedia>
        <EmptyTitle className="text-title-s font-semibold">{title}</EmptyTitle>
        <EmptyDescription className="text-body">{description}</EmptyDescription>
      </EmptyHeader>
      {status === "error" ? (
        <EmptyContent>
          <Button variant="outline" onClick={onRetry}>
            {t("scrutinyCaseScreen_tryAgain")}
          </Button>
        </EmptyContent>
      ) : null}
    </Empty>
  );
}
