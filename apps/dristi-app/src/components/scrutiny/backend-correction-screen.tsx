"use client";

import * as React from "react";
import Link from "next/link";
import { PlugZapIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { isNotIntegratedError } from "@/lib/data/source";
import { notify } from "@/components/feedback";
import { buildCorrectionDefects } from "@/lib/filing/correction-draft";
import { saveCorrectionField } from "@/lib/filing/correction-save";
import { getCaseFilingRepository } from "@/lib/filing/data";
import { isUnansweredFlagsError } from "@/lib/filing/data/correction-errors";
import type { CorrectionDefect } from "@/lib/filing/data/repository";
import { correctionDraftId, ensureCorrectionDraft } from "@/lib/filing/ensure-correction-draft";
import { useProfile } from "@/lib/filing/profile";
import { FilingProvider } from "@/lib/filing/store";
import type { FilingDraft } from "@/lib/filing/types";
import type { Case, Defect, Task } from "@/lib/tasks/types";
import { CorrectionScreen, type CorrectionBackend } from "@/components/scrutiny/correction-screen";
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

const RETURNED_TAB = "/filings?tab=returned";

type Loaded = {
  draftId: string;
  task: Task;
  kase: Case;
  /** Maps each defect's number back to its backend flag, for routing commits. */
  byN: Map<number, CorrectionDefect>;
  /** Flags the screen cannot render, by flag id — named when a resubmit is refused. */
  unshown: Map<string, CorrectionDefect>;
};
type Status = "loading" | "ready" | "not-found" | "error" | "not-connected";

/**
 * Mount the correction screen against a real backend case — the "Returned from scrutiny"
 * route in api mode.
 *
 * It reads the corrections, hydrates a draft from the case, and hands the screen the
 * `task`/`kase`/defects it expects plus a `backend` that writes through: edits saved to the
 * case, keeps explained, and the resubmit. One screen, both modes — the `backend` prop is
 * the only thing that switches the write path from the sandbox tasks store.
 */
export function BackendCorrectionScreen({ caseId }: { caseId: string }) {
  const t = useTranslations();
  const { profile } = useProfile();
  const [status, setStatus] = React.useState<Status>("loading");
  const [loaded, setLoaded] = React.useState<Loaded | null>(null);

  /**
   * What has already been persisted, by defect number, as a signature of its resolution.
   * The screen's commit is debounced and fires with *every* still-pending change each time
   * (the record it compares against never updates here), so this skips re-saving a field
   * that has not changed since its last save. A ref, so it survives re-renders; cleared when
   * the case changes.
   */
  const committedRef = React.useRef(new Map<number, string>());
  React.useEffect(() => {
    committedRef.current = new Map();
  }, [caseId]);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const corrections = await getCaseFilingRepository().getCorrections(caseId);
        if (cancelled) return;
        if (!corrections) {
          setStatus("not-found");
          return;
        }
        const draft = await ensureCorrectionDraft(caseId, profile ?? null);
        if (cancelled) return;
        const { defects, byN, unshown } = buildCorrectionDefects(corrections, draft);
        setLoaded({
          draftId: correctionDraftId(caseId),
          task: buildTask(caseId, defects),
          kase: buildCase(caseId, draft),
          byN,
          unshown: new Map(unshown.map((item) => [item.id, item])),
        });
        setStatus("ready");
      } catch (error) {
        if (cancelled) return;
        setStatus(isNotIntegratedError(error) ? "not-connected" : "error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [caseId, profile]);

  /**
   * The write path the screen uses in api mode: edits are saved to the case (the backend
   * records the correction from the change itself), keeps are explained, and submit sends
   * the corrections on to be signed again. Errors surface as a toast and leave the change
   * uncommitted, so the next commit retries it.
   */
  const backend = React.useMemo<CorrectionBackend | undefined>(() => {
    if (!loaded) return undefined;
    const repo = getCaseFilingRepository();
    const { byN, unshown } = loaded;
    const committed = committedRef.current;
    return {
      async commit(changes, draft) {
        for (const change of changes) {
          const flag = byN.get(change.n);
          const resolution = change.resolution;
          // No backend flag (a form-only target) or a reverted change: nothing to persist.
          if (!flag || !resolution) continue;
          const signature = `${resolution.how}:${resolution.value ?? ""}:${resolution.reason ?? ""}`;
          if (committed.get(change.n) === signature) continue;
          try {
            if (resolution.how === "kept") {
              await repo.explainFlag(caseId, flag.id, resolution.reason ?? "");
            } else if (resolution.how === "edited") {
              await saveCorrectionField(repo, caseId, flag.ref, draft);
            } else {
              // "replaced": document re-uploads are not wired into this retrofit yet.
              continue;
            }
            committed.set(change.n, signature);
          } catch {
            notify.error(t("returnedCorrection_couldNotSaveTryAgain"));
          }
        }
      },
      async submit() {
        try {
          await repo.submitCorrections(caseId);
        } catch (error) {
          if (isUnansweredFlagsError(error)) {
            // Every flag sent back must be answered first (spec 0024 §5.3). Some may be
            // items this screen cannot show yet; name those, since the filer cannot find
            // them here.
            const hidden = error.flagIds.flatMap((id) => {
              const item = unshown.get(id);
              return item ? [item.label || item.ref] : [];
            });
            notify.error(
              hidden.length
                ? t("returnedCorrection_itemsNotOnThisScreen", { items: hidden.join(", ") })
                : t("returnedCorrection_answerEveryItemFirst", {
                    count: error.flagIds.length || "—",
                  }),
            );
          } else {
            notify.error(t("returnedCorrection_couldNotSubmitTryAgain"));
          }
          throw error;
        }
      },
    };
  }, [loaded, caseId, t]);

  if (status !== "ready" || !loaded) {
    // "ready" without data cannot happen; treat it as still loading.
    const messageStatus = status === "ready" ? "loading" : status;
    return (
      <main className="mx-auto w-full max-w-2xl px-6 py-16">
        <Message status={messageStatus} />
      </main>
    );
  }

  return (
    <FilingProvider
      draftId={loaded.draftId}
      fallback={
        <main className="mx-auto w-full max-w-2xl px-6 py-16">
          <Message status="loading" />
        </main>
      }
      notFound={
        <main className="mx-auto w-full max-w-2xl px-6 py-16">
          <Message status="error" />
        </main>
      }
    >
      <CorrectionScreen task={loaded.task} kase={loaded.kase} backend={backend} />
    </FilingProvider>
  );
}

/** A `returned` task that carries the backend defects, for the screen to render. */
function buildTask(caseId: string, defects: Defect[]): Task {
  const now = new Date().toISOString();
  return {
    id: caseId,
    caseId,
    kind: "returned",
    title: "Fix the returned filing",
    why: { event: "Scrutiny returned the filing for correction", at: now },
    whatToDo: "Correct the flagged items and resubmit.",
    dueKind: "none",
    isBlocking: false,
    createdAt: now,
    systemObservable: false,
    status: "open",
    history: [],
    returned: { by: "scrutiny", at: now, defects },
    draftId: correctionDraftId(caseId),
  };
}

/** The case the screen's header reads, from the hydrated draft's parties. */
function buildCase(caseId: string, draft: FilingDraft): Case {
  const complainant = draft.complainants[0]?.name?.trim();
  const accused = draft.accused[0]?.name?.trim();
  const parties = complainant && accused ? `${complainant} v. ${accused}` : complainant || "—";
  return {
    id: caseId,
    stNumber: "",
    cnr: "",
    parties,
    court: "",
    stage: "Returned from scrutiny",
    signatories: [],
    advocates: [],
  };
}

function Message({ status }: { status: Exclude<Status, "ready"> }) {
  const t = useTranslations();
  if (status === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center justify-center gap-3 py-12 text-body text-muted-foreground"
      >
        <Spinner />
        {t("returnedCorrection_loadingTheFlaggedItems")}
      </div>
    );
  }
  const notConnected = status === "not-connected";
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          {notConnected ? <PlugZapIcon aria-hidden /> : <TriangleAlertIcon aria-hidden />}
        </EmptyMedia>
        <EmptyTitle className="text-title-s font-semibold">
          {status === "not-found"
            ? t("returnedCorrection_filingNotFound")
            : notConnected
              ? t("returnedCorrection_notConnectedYet")
              : t("returnedCorrection_couldNotLoadTheItems")}
        </EmptyTitle>
        <EmptyDescription className="text-body">
          {status === "not-found"
            ? t("returnedCorrection_thatReturnedFilingCouldNot")
            : notConnected
              ? t("returnedCorrection_theCorrectionsAreNotConnected")
              : t("returnedCorrection_somethingWentWrongTryAgain")}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild variant="outline">
          <Link href={RETURNED_TAB}>{t("returnedCorrection_backToReturnedFilings")}</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
