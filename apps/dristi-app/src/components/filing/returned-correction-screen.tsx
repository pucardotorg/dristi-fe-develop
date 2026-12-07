"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2Icon, FileSearchIcon, PlugZapIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { isNotIntegratedError } from "@/lib/data/source";
import { getCaseFilingRepository } from "@/lib/filing/data";
import { correctionSections, type CorrectionSection } from "@/lib/filing/correction-sections";
import { editTargetFor, editValue, type EditTarget } from "@/lib/filing/correction-edit";
import { useCorrections, type CorrectionsStatus } from "@/lib/filing/use-corrections";
import type { CaseRead, EvidenceInfo } from "@/lib/filing/data/cases-api";
import type { CorrectionDefect, Corrections } from "@/lib/filing/data/repository";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

const RETURNED_TAB = "/filings?tab=returned";

type WriteError = "generic" | "not-connected";
function writeError(error: unknown): WriteError {
  return isNotIntegratedError(error) ? "not-connected" : "generic";
}

/** How an item was handled, for the section counts and the submit gate. */
type Handled = "corrected" | "kept";

/**
 * The returned-filing correction screen, section by section. A left rail lists the flagged
 * sections; the panel shows that section's items. For each, the advocate either **corrects
 * the value** (an inline editor saved to the case — the backend resolves the flag on the
 * change) or **keeps it as filed** with an explanation. Submit sends the case on to be
 * signed again.
 *
 * Everything goes through the filing repository, so the same screen serves the sandbox and
 * the backend; where the case can't be read (or in the sandbox) the editors are off and the
 * item falls back to keep-as-filed.
 */
export function ReturnedCorrectionScreen({ caseId }: { caseId: string }) {
  const { corrections, caseRead, status, reload } = useCorrections(caseId);

  if (status === "ready" && corrections) {
    return <CorrectionsView caseId={caseId} corrections={corrections} caseRead={caseRead} />;
  }

  const messageStatus = status === "ready" ? "loading" : status;
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-16">
      <CorrectionsMessage status={messageStatus} onRetry={reload} />
    </main>
  );
}

function CorrectionsView({
  caseId,
  corrections,
  caseRead,
}: {
  caseId: string;
  corrections: Corrections;
  caseRead: CaseRead | null;
}) {
  const t = useTranslations();
  const { round } = corrections;
  const sections = React.useMemo(() => correctionSections(corrections), [corrections]);
  const total = sections.reduce((n, s) => n + s.defects.length, 0);
  const repo = React.useMemo(() => getCaseFilingRepository(), []);

  const [activeId, setActiveId] = React.useState(() => sections[0]?.id ?? "");
  const active = sections.find((s) => s.id === activeId) ?? sections[0];

  // What's been handled so far, by flag id — seeded from answers the backend already holds.
  const [handled, setHandled] = React.useState<Record<string, Handled>>(() =>
    Object.fromEntries(
      sections
        .flatMap((s) => s.defects)
        .filter((d) => d.answer)
        .map((d) => [d.id, "kept" as const]),
    ),
  );
  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<WriteError | null>(null);
  const [doneStatus, setDoneStatus] = React.useState<string | null>(null);

  const handledCount = Object.keys(handled).length;
  const markHandled = React.useCallback((id: string, how: Handled) => {
    setHandled((prev) => ({ ...prev, [id]: how }));
  }, []);

  async function submit() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await repo.submitCorrections(caseId);
      setDoneStatus(result.caseStatus || "PENDING_SIGN");
    } catch (error) {
      setSubmitError(writeError(error));
    } finally {
      setSubmitting(false);
    }
  }

  if (doneStatus) {
    return (
      <main className="mx-auto w-full max-w-2xl px-6 py-16">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CheckCircle2Icon aria-hidden className="text-success-ink" />
            </EmptyMedia>
            <EmptyTitle className="text-title-s font-semibold">
              {t("returnedCorrection_correctionsSubmitted")}
            </EmptyTitle>
            <EmptyDescription className="text-body">
              {t("returnedCorrection_theCaseIsNowAwaitingSignatures")}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild variant="outline">
              <Link href={RETURNED_TAB}>{t("returnedCorrection_backToReturnedFilings")}</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
      <div className="flex flex-col gap-2">
        <p className="text-body-compact font-medium text-muted-foreground">
          {round
            ? t("returnedCorrection_roundNumber", { round: String(round) })
            : t("returnedCorrection_returnedFromScrutiny")}
        </p>
        <h1 className="text-title font-semibold">{t("returnedCorrection_itemsToFix")}</h1>
        <p className="text-body text-muted-foreground">
          {t("returnedCorrection_scrutinyFlaggedCountItems", { count: String(total) })}
        </p>
      </div>

      {corrections.comment ? (
        <Card variant="raised" size="sm">
          <p className="text-caption font-semibold text-muted-foreground">
            {t("returnedCorrection_registryComment")}
          </p>
          <p className="text-body break-words">{corrections.comment}</p>
        </Card>
      ) : null}

      {total === 0 ? (
        <Card variant="raised" size="sm">
          <p className="text-body text-muted-foreground">
            {t("returnedCorrection_nothingFlagged")}
          </p>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[13rem_1fr]">
          <SectionRail
            sections={sections}
            activeId={active?.id ?? ""}
            handled={handled}
            onSelect={setActiveId}
          />
          <section aria-label={active?.label} className="flex min-w-0 flex-col gap-2">
            <h2 className="text-title-s font-semibold">{active?.label}</h2>
            <Card variant="raised" size="sm" className="gap-0 py-0">
              <ul className="flex flex-col divide-y divide-hairline">
                {(active?.defects ?? []).map((defect) => (
                  <DefectRow
                    key={defect.id}
                    caseId={caseId}
                    defect={defect}
                    caseRead={caseRead}
                    handled={handled[defect.id] ?? null}
                    onHandled={markHandled}
                  />
                ))}
              </ul>
            </Card>
          </section>
        </div>
      )}

      <div className="flex flex-col gap-2 border-t border-hairline pt-4">
        {submitError ? (
          <p role="alert" className="text-body-compact text-destructive-ink">
            {submitError === "not-connected"
              ? t("returnedCorrection_notConnectedToTheBackendYet")
              : t("returnedCorrection_couldNotSubmitTryAgain")}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={handledCount === 0 || submitting} onClick={submit}>
            {submitting ? <Spinner /> : null}
            {t("returnedCorrection_sendCorrectionsBack")}
          </Button>
          <Button asChild variant="outline">
            <Link href={RETURNED_TAB}>{t("returnedCorrection_backToReturnedFilings")}</Link>
          </Button>
          {handledCount === 0 && total > 0 ? (
            <span className="text-body-compact text-muted-foreground">
              {t("returnedCorrection_handleAtLeastOne")}
            </span>
          ) : null}
        </div>
      </div>
    </main>
  );
}

/** The left rail: the flagged sections, each with how many of its items are handled. */
function SectionRail({
  sections,
  activeId,
  handled,
  onSelect,
}: {
  sections: CorrectionSection[];
  activeId: string;
  handled: Record<string, Handled>;
  onSelect: (id: string) => void;
}) {
  return (
    <nav aria-label="Sections" className="flex flex-col gap-1 lg:sticky lg:top-6 lg:self-start">
      {sections.map((section) => {
        const done = section.defects.filter((d) => handled[d.id]).length;
        const all = done === section.defects.length;
        const activeRow = section.id === activeId;
        return (
          <button
            key={section.id}
            type="button"
            aria-current={activeRow ? "true" : undefined}
            onClick={() => onSelect(section.id)}
            className={cn(
              "flex items-center gap-2 rounded-md px-3 py-2 text-left text-body-compact transition-colors",
              "outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              activeRow ? "bg-secondary font-medium" : "hover:bg-accent",
            )}
          >
            <span className="min-w-0 flex-1 truncate">{section.label}</span>
            {all ? (
              <CheckCircle2Icon aria-hidden className="size-4 shrink-0 text-success-ink" />
            ) : (
              <span className="shrink-0 text-caption tabular-nums text-muted-foreground">
                {done}/{section.defects.length}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}

const INPUT_TYPE = { date: "date", amount: "number", text: "text" } as const;

function DefectRow({
  caseId,
  defect,
  caseRead,
  handled,
  onHandled,
}: {
  caseId: string;
  defect: CorrectionDefect;
  caseRead: CaseRead | null;
  handled: Handled | null;
  onHandled: (id: string, how: Handled) => void;
}) {
  const t = useTranslations();
  const repo = React.useMemo(() => getCaseFilingRepository(), []);
  // The case is settled before this renders, so the target is stable from mount.
  const target = React.useMemo(() => editTargetFor(defect, caseRead), [defect, caseRead]);
  const canEdit = target.kind !== "none";

  const [mode, setMode] = React.useState<"edit" | "keep">(canEdit ? "edit" : "keep");
  const [value, setValue] = React.useState(() =>
    target.kind === "evidence" || target.kind === "details" ? target.value : "",
  );
  const [note, setNote] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<WriteError | null>(null);

  async function run(action: () => Promise<void>, how: Handled) {
    setSaving(true);
    setError(null);
    try {
      await action();
      onHandled(defect.id, how);
    } catch (err) {
      setError(writeError(err));
    } finally {
      setSaving(false);
    }
  }

  const saveValue = () =>
    run(async () => {
      if (target.kind === "evidence") {
        // The row's own evidence_info with the one flagged key changed. It is the backend's
        // own object (string/number/boolean values), so narrowing it to EvidenceInfo is safe.
        const evidenceInfo = {
          ...target.evidenceInfo,
          [target.key]: editValue(target.control, value),
        } as EvidenceInfo;
        await repo.updateEvidence(target.caseEvidenceId, { evidenceInfo });
      } else if (target.kind === "details") {
        await repo.saveDetails(caseId, target.section, {
          ...target.data,
          [target.key]: editValue(target.control, value),
        });
      }
    }, "corrected");

  const replace = () =>
    run(async () => {
      if (target.kind === "document" && file) {
        await repo.replaceDocument(target.caseDocumentId, file, file.name);
      }
    }, "corrected");

  const keep = () => run(() => repo.explainFlag(caseId, defect.id, note.trim()), "kept");

  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-body-compact font-medium">{defect.label}</span>
        {defect.reason ? <Badge variant="secondary">{defect.reason}</Badge> : null}
        {handled ? (
          <Badge variant="secondary" className="ms-auto gap-1">
            <CheckCircle2Icon aria-hidden className="size-3.5" />
            {handled === "corrected"
              ? t("returnedCorrection_corrected")
              : t("returnedCorrection_keptAsFiled")}
          </Badge>
        ) : null}
      </div>
      {defect.note ? (
        <p className="text-body-compact break-words">
          <span className="text-muted-foreground">{t("returnedCorrection_officersNote")}: </span>
          {defect.note}
        </p>
      ) : null}

      {handled ? null : target.kind === "document" ? (
        <DocumentReplace
          file={file}
          saving={saving}
          error={error}
          onPick={setFile}
          onReplace={replace}
        />
      ) : canEdit && mode === "edit" ? (
        <ValueEditor
          target={target}
          value={value}
          saving={saving}
          error={error}
          onChange={setValue}
          onSave={saveValue}
          onKeepInstead={() => setMode("keep")}
        />
      ) : (
        <KeepAsFiled
          note={note}
          saving={saving}
          error={error}
          canEditBack={canEdit}
          onChange={setNote}
          onKeep={keep}
          onEditInstead={() => setMode("edit")}
        />
      )}
    </li>
  );
}

function ValueEditor({
  target,
  value,
  saving,
  error,
  onChange,
  onSave,
  onKeepInstead,
}: {
  target: Extract<EditTarget, { kind: "evidence" | "details" }>;
  value: string;
  saving: boolean;
  error: WriteError | null;
  onChange: (value: string) => void;
  onSave: () => void;
  onKeepInstead: () => void;
}) {
  const t = useTranslations();
  return (
    <Field data-invalid={!!error} className="gap-1.5">
      <FieldLabel className="text-caption text-muted-foreground">
        {t("returnedCorrection_correctedValue")}
      </FieldLabel>
      <Input
        type={INPUT_TYPE[target.control]}
        value={value}
        disabled={saving}
        onChange={(event) => onChange(event.target.value)}
        className="max-w-xs"
      />
      {error ? <FieldError>{writeErrorMessage(t, error)}</FieldError> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" disabled={!value.trim() || saving} onClick={onSave}>
          {saving ? <Spinner /> : null}
          {t("returnedCorrection_saveCorrection")}
        </Button>
        <Button size="xs" variant="ghost" disabled={saving} onClick={onKeepInstead}>
          {t("returnedCorrection_keepAsFiledInstead")}
        </Button>
      </div>
    </Field>
  );
}

function DocumentReplace({
  file,
  saving,
  error,
  onPick,
  onReplace,
}: {
  file: File | null;
  saving: boolean;
  error: WriteError | null;
  onPick: (file: File | null) => void;
  onReplace: () => void;
}) {
  const t = useTranslations();
  return (
    <Field data-invalid={!!error} className="gap-1.5">
      <FieldLabel className="text-caption text-muted-foreground">
        {t("returnedCorrection_replaceThisDocument")}
      </FieldLabel>
      <input
        type="file"
        disabled={saving}
        onChange={(event) => onPick(event.target.files?.[0] ?? null)}
        className="text-body-compact file:me-3 file:rounded-md file:border file:border-hairline file:bg-background file:px-3 file:py-1.5"
      />
      {error ? <FieldError>{writeErrorMessage(t, error)}</FieldError> : null}
      <div>
        <Button size="sm" variant="outline" disabled={!file || saving} onClick={onReplace}>
          {saving ? <Spinner /> : null}
          {t("returnedCorrection_replaceDocument")}
        </Button>
      </div>
    </Field>
  );
}

function KeepAsFiled({
  note,
  saving,
  error,
  canEditBack,
  onChange,
  onKeep,
  onEditInstead,
}: {
  note: string;
  saving: boolean;
  error: WriteError | null;
  canEditBack: boolean;
  onChange: (note: string) => void;
  onKeep: () => void;
  onEditInstead: () => void;
}) {
  const t = useTranslations();
  return (
    <Field data-invalid={!!error} className="gap-1.5">
      <FieldLabel className="text-caption text-muted-foreground">
        {t("returnedCorrection_keepAsFiledExplainWhy")}
      </FieldLabel>
      <Textarea
        className="max-h-32 min-h-14"
        placeholder={t("returnedCorrection_eGTheDateIsCorrectOn")}
        value={note}
        disabled={saving}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? <FieldError>{writeErrorMessage(t, error)}</FieldError> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" disabled={!note.trim() || saving} onClick={onKeep}>
          {saving ? <Spinner /> : null}
          {t("returnedCorrection_keepAsFiled")}
        </Button>
        {canEditBack ? (
          <Button size="xs" variant="ghost" disabled={saving} onClick={onEditInstead}>
            {t("returnedCorrection_correctItInstead")}
          </Button>
        ) : null}
      </div>
    </Field>
  );
}

function writeErrorMessage(t: ReturnType<typeof useTranslations>, error: WriteError): string {
  return error === "not-connected"
    ? t("returnedCorrection_notConnectedToTheBackendYet")
    : t("returnedCorrection_couldNotSaveTryAgain");
}

function CorrectionsMessage({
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
        {t("returnedCorrection_loadingTheFlaggedItems")}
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
      ? t("returnedCorrection_couldNotLoadTheItems")
      : status === "not-found"
        ? t("returnedCorrection_filingNotFound")
        : t("returnedCorrection_notConnectedYet");

  const description =
    status === "error"
      ? t("returnedCorrection_somethingWentWrongTryAgain")
      : status === "not-found"
        ? t("returnedCorrection_thatReturnedFilingCouldNot")
        : t("returnedCorrection_theCorrectionsAreNotConnected");

  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">{icon}</EmptyMedia>
        <EmptyTitle className="text-title-s font-semibold">{title}</EmptyTitle>
        <EmptyDescription className="text-body">{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        {status === "error" ? (
          <Button variant="outline" onClick={onRetry}>
            {t("returnedCorrection_tryAgain")}
          </Button>
        ) : (
          <Button asChild variant="outline">
            <Link href={RETURNED_TAB}>{t("returnedCorrection_backToReturnedFilings")}</Link>
          </Button>
        )}
      </EmptyContent>
    </Empty>
  );
}

export type { CorrectionsStatus };
