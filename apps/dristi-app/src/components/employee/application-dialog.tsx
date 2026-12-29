"use client";

import * as React from "react";
import { CaseTypeLine } from "@/components/cases/case-type-line";
import { useCaseType, useShowsCaseType } from "@/components/cases/use-case-type-label";
import { useSearchParams } from "next/navigation";

import { ReviewRow } from "@/components/cases/filing-form-shared";
import { ChromeDialogContent } from "@/components/chrome/app-chrome";
import { Identifier } from "@/components/chrome/identifier";
import { useObjectUrl } from "@/components/document-preview";
import {
  LinkedDocumentViewer,
  type ViewerDocument,
} from "@/components/linked-documents/linked-document-viewer";
import { useCourtText } from "@/components/court/court-provider";
import { PdfPages } from "@/components/linked-documents/pdf-pages";
import { ApplicationDecisionPanel } from "@/components/employee/application-decision-panel";
import { ApplicationFacsimile } from "@/components/employee/application-review-dialog";
import { Badge } from "@/components/ui/badge";
import { DescriptionList } from "@/components/ui/description-list";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { decodeDraft, liveFiles, storedFileNames } from "@/lib/applications/form-codec";
import {
  applicationEntries,
  buildGeneratedApplication,
  downloadApplicationText,
} from "@/lib/cases/application-document";
import type { LifecycleApplication } from "@/lib/applications/lifecycle";
import { liveFormOf, today, useLifecycleApplications } from "@/lib/applications/store";
import { formatCaseDate, partiesLabel } from "@/lib/cases/types";
import { CURRENT_STAFF } from "@/lib/employee/content";
import { objectionLine, queueOf, shortDate, statusLine } from "@/lib/employee/application-queue";
import {
  caseOf,
  causeTitleOf,
  courtDocumentOf,
  nextHearingOf,
} from "@/lib/employee/application-tasks";
import {
  applicationRun,
  groupOfPart,
  type ApplicationGroup,
} from "@/lib/linked-documents/application-run";
import { saveBlob, saveText } from "@/lib/linked-documents/save";
import { useTranslations } from "next-intl";
import { translateText } from "@/i18n/translate-text";
import type { MessageKey } from "@/i18n/messages";

const QUEUE_LABEL: Record<string, MessageKey> = {
  onboard: "applicationDialog_toOnboard",
  decide: "applicationDialog_toDecide",
  signing: "applicationDialog_orderAwaitingSignature",
  later: "applicationDialog_upcoming",
  closed: "applicationDialog_closed",
  archive: "applicationDialog_archive",
};

/**
 * One application, opened from the Applications list as a pop-up (owner, 2026-10-21: the
 * list beside the application "is actually a distraction … make this a pop-up like it was
 * before").
 *
 * The left holds the facts and what can be done; the right is the paper. Once the
 * application has been onboarded, the papers linked to it — **the order(s) already passed
 * on it** and **the objection** from the other side — are read in the same place, a switch
 * above the paper, so they are read in the application's context rather than looked up.
 *
 * **Every act is an order** (owner, 2026-10-21). Onboarding, when it will be decided and
 * whether objections are called for are not a system action here any more: *Pass an
 * order* opens the order screen, where they are the Application item of the order's data
 * (`application-outcome.ts`). The application moves once that order is signed and its
 * data complete (`application-outcome-steps.ts`).
 */
export function ApplicationDialog({
  applicationId,
  view,
  onOpenChange,
  onReturnFocus,
  onDone,
}: {
  /** An order passed from the quick order on this application: move on to the next. */
  onDone: (applicationId: string, message: string) => void;
  applicationId: string | null;
  /** The list it was opened from, carried to the order screen for the way back. */
  view: string;
  onOpenChange: (open: boolean) => void;
  onReturnFocus: () => void;
}) {
  const apps = useLifecycleApplications();
  const app = applicationId ? apps.find((item) => item.id === applicationId) : undefined;
  return (
    <Dialog open={Boolean(app)} onOpenChange={onOpenChange}>
      {app ? (
        <ApplicationDialogBody
          key={app.id}
          app={app}
          all={apps}
          view={view}
          onReturnFocus={onReturnFocus}
          onDone={onDone}
        />
      ) : null}
    </Dialog>
  );
}

function ApplicationDialogBody({
  app,
  all,
  view,
  onReturnFocus,
  onDone,
}: {
  app: LifecycleApplication;
  all: LifecycleApplication[];
  view: string;
  onReturnFocus: () => void;
  onDone: (applicationId: string, message: string) => void;
}) {
  const t = useTranslations();
  const courtText = useCourtText();
  const on = today();
  const record = caseOf(app);
  const typeShown = useShowsCaseType();
  const caseType = useCaseType(record ?? {});
  const document = React.useMemo(() => courtDocumentOf(app, caseType), [app, caseType]);
  const court = courtText(t("applicationDialog_beforeTheCourt", { court: CURRENT_STAFF.court }));
  const matter = record ? partiesLabel(record) : causeTitleOf(app);
  const [expanded, setExpanded] = React.useState(false);
  /* Where the reader is lives in the URL (`doc`, `page`), so a link opens on the same
     document and page. Written with replaceState: reading is not navigation. */
  const searchParams = useSearchParams();
  const linkedDoc = searchParams.get("doc") ?? undefined;
  const linkedPage = Number.parseInt(searchParams.get("page") ?? "", 10);
  const keepPosition = React.useCallback(({ id, page }: { id: string; page: number }) => {
    const url = new URL(window.location.href);
    if (id === "application" && page <= 1) url.searchParams.delete("doc");
    else url.searchParams.set("doc", id);
    if (page > 1) url.searchParams.set("page", String(page));
    else url.searchParams.delete("page");
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  }, []);

  /* The application, then what is linked to it, read in one scroll (Linked documents,
     round 3c B; owner, 24 Nov 2026): the documents attached to it, the objection, and the
     orders passed on it, oldest first — the order the case file reads them in. The bytes
     of an attached file are only kept for the visit it was attached in. */
  const documents = React.useMemo<ViewerDocument[]>(() => {
    const live = liveFiles(liveFormOf(app.id));
    const names = live.length > 0 ? live.map((file) => file.name) : storedFileNames(app.form);
    const groups: Record<ApplicationGroup, string> = {
      attached: t("applicationDialog_groupAttached"),
      objection: t("applicationDialog_groupObjection"),
      orders: t("applicationDialog_groupOrders"),
    };
    /* What was entered and the paper's text, for a document generated from a form. */
    const formOf = (filed: LifecycleApplication) => {
      if (!record) return {};
      const draft = decodeDraft(filed.form);
      const generated = buildGeneratedApplication(draft, record, filed.side, caseType);
      const rows = applicationEntries(draft, record);
      return {
        data: rows.length > 0 ? <FormData rows={rows} /> : undefined,
        onDownload: generated ? () => downloadApplicationText(generated, record) : undefined,
      };
    };
    const orderDownload = (name: string, lines: (string | undefined)[]) => () =>
      saveText(lines.filter((line) => line !== undefined).join("\n\n"), name);
    const orderLines = (id: string, signedOn: string, text: string, title?: string) => [
      court,
      record
        ? t("applicationDialog_caseNoCaseNumber", { caseNumber: record.caseNumber })
        : undefined,
      matter,
      t("applicationDialog_orderIdFormatCaseDate", {
        id,
        formatCaseDate: formatCaseDate(signedOn),
      }),
      title,
      text.trim() || t("applicationDialog_theOrdersWordsWereNotRecorded"),
      t("applicationDialog_signedByTheJudicialMagistrateOf", {
        formatCaseDate: formatCaseDate(signedOn),
      }),
    ];
    return applicationRun(app, all, names).map(({ id, part }): ViewerDocument => {
      const groupKey = groupOfPart(part);
      const group = groupKey ? groups[groupKey] : undefined;
      switch (part.kind) {
        case "application":
          return {
            id,
            name: document?.title ?? app.typeLabel,
            kindLabel: t("applicationDialog_kindApplication"),
            ...formOf(app),
            content: document ? (
              <ApplicationFacsimile document={document} />
            ) : (
              <p className="p-6 text-body text-muted-foreground">
                {t("applicationDialog_theApplicationsTextCouldNotBe")}
              </p>
            ),
          };
        case "attachment": {
          const file = live[part.index];
          return {
            id,
            group,
            name: part.fileName,
            kindLabel: t("applicationDialog_kindAttached"),
            missing: !file,
            /* A PDF reads as its pages in the run; a picture is one sheet. */
            paged: file?.type === "application/pdf",
            content: file ? <AttachedFile file={file} /> : null,
            onDownload: file ? () => saveBlob(file, file.name) : undefined,
          };
        }
        case "objection": {
          const objectionDocument = courtDocumentOf(part.objection, caseType);
          return {
            id,
            group,
            name: `Objection from the ${part.objection.side}`,
            kindLabel: t("applicationDialog_kindObjection"),
            ...formOf(part.objection),
            content:
              objectionDocument && objectionDocument.paragraphs.length > 0 ? (
                <ApplicationFacsimile document={objectionDocument} />
              ) : (
                <ObjectionPaper objection={part.objection} court={court} />
              ),
          };
        }
        case "no-objection":
          return {
            id,
            group,
            name: t("applicationDialog_objectionNotFiled"),
            kindLabel: t("applicationDialog_kindObjection"),
            content: <NoObjection app={app} on={on} />,
          };
        case "order": {
          const name = `${translateText(t, part.order.title)} - ${formatCaseDate(part.order.signedOn)}`;
          return {
            id,
            group,
            name,
            kindLabel: t("applicationDialog_kindOrder"),
            onDownload: orderDownload(
              name,
              orderLines(
                part.order.id,
                part.order.signedOn,
                part.order.text,
                translateText(t, part.order.title),
              ),
            ),
            content: (
              <OrderPaper
                court={court}
                caseNumber={record?.caseNumber}
                matter={matter}
                id={part.order.id}
                title={translateText(t, part.order.title)}
                text={part.order.text}
                signedOn={part.order.signedOn}
              />
            ),
          };
        }
        case "linked-order": {
          const name = `Order ${part.order.id} - ${formatCaseDate(part.order.signedOn)}`;
          return {
            id,
            group,
            name,
            kindLabel: t("applicationDialog_kindOrder"),
            onDownload: orderDownload(
              name,
              orderLines(part.order.id, part.order.signedOn, part.order.text),
            ),
            content: (
              <OrderPaper
                court={court}
                caseNumber={record?.caseNumber}
                matter={matter}
                id={part.order.id}
                text={part.order.text}
                signedOn={part.order.signedOn}
              />
            ),
          };
        }
      }
    });
  }, [app, all, document, record, caseType, court, matter, on, t]);

  return (
    <ChromeDialogContent
      /* As big as the page column allows (16px clear all round): a reading surface, not a
         pop-up. */
      className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-none md:h-[calc(100dvh-2rem)]"
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        onReturnFocus();
      }}
    >
      <DialogHeader className="shrink-0 gap-1 px-6 py-4 pr-16">
        <div className="flex flex-wrap items-center gap-2">
          <DialogTitle className="text-title-s font-semibold">{app.typeLabel}</DialogTitle>
          <StageBadge app={app} on={on} />
        </div>
        <DialogDescription className="text-body-compact text-muted-foreground">
          {causeTitleOf(app)}
          {record && !typeShown ? (
            <>
              {" · "}
              <Identifier value={record.caseNumber} label={t("applicationDialog_caseNumber")} />
            </>
          ) : null}
          {/* The type and the number stand on a line of their own at every size (owner,
              2026-12-28). */}
          {record && typeShown ? (
            <CaseTypeLine record={record} className="mt-1" typeClassName="text-body-compact">
              <Identifier value={record.caseNumber} label={t("applicationDialog_caseNumber")} />
            </CaseTypeLine>
          ) : null}
        </DialogDescription>
      </DialogHeader>
      <Separator />

      {/* The run on the left owns the width; the facts and what can be done sit beside
          it. Under lg they stack, the viewer first at a reading height. */}
      <div
        className={cn(
          "grid min-h-0 flex-1 overflow-y-auto lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden",
          !expanded && "lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]",
        )}
      >
        <LinkedDocumentViewer
          documents={documents}
          mainNamed
          initialId={linkedDoc}
          initialPage={Number.isFinite(linkedPage) ? linkedPage : undefined}
          onPositionChange={keepPosition}
          expand={{ expanded, onToggle: () => setExpanded((value) => !value) }}
          className={cn("lg:h-auto", expanded ? "h-[80dvh]" : "h-[70dvh]")}
        />

        {/* Expand folds this column away for the paper; kept mounted, so a half-made
            choice is still there when it comes back. Keyed by application: a half-made
            choice never carries onto the next one. */}
        <div className={expanded ? "hidden" : "contents"}>
          <ApplicationDecisionPanel
            key={app.id}
            app={app}
            on={on}
            view={view}
            lead={
              <DescriptionList className="py-2">
                <Facts app={app} on={on} />
              </DescriptionList>
            }
            onDone={(message) => onDone(app.id, message)}
          />
        </div>
      </div>
    </ChromeDialogContent>
  );
}

/** What was entered on the form, as the form names each field (CFL-21's data view). */
function FormData({ rows }: { rows: { term: string; value: string }[] }) {
  return (
    <div className="rounded-md bg-card px-6 py-2 ring-1 ring-hairline">
      <DescriptionList>
        {rows.map((row, index) => (
          <ReviewRow key={`${index}-${row.term}`} term={row.term}>
            <span className="whitespace-pre-wrap">{row.value}</span>
          </ReviewRow>
        ))}
      </DescriptionList>
    </div>
  );
}

/** A file attached to the application, held for this visit: a picture, or a PDF page. */
function AttachedFile({ file }: { file: File }) {
  const url = useObjectUrl(file);
  if (!url) return null;
  if (file.type.startsWith("image/")) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element -- an object URL for a file in memory */
      <img
        src={url}
        alt={file.name}
        className="block h-auto w-full rounded-md bg-paper ring-1 ring-hairline"
      />
    );
  }
  if (file.type === "application/pdf") {
    return <PdfPages src={url} title={file.name} onDownload={() => saveBlob(file, file.name)} />;
  }
  return (
    <iframe
      src={url}
      title={file.name}
      className="block w-full rounded-md bg-paper ring-1 ring-hairline"
      style={{ aspectRatio: "1 / 1.414" }}
    />
  );
}

function StageBadge({ app, on }: { app: LifecycleApplication; on: string }) {
  const t = useTranslations();
  const queue = queueOf(app, on);
  if (queue === "closed" || queue === "archive") {
    return (
      <Badge
        variant={
          app.status === "accepted"
            ? "success"
            : app.status === "rejected" || app.status === "dismissed"
              ? "destructive"
              : "secondary"
        }
      >
        {app.decisionLabel || statusLine(app, on).word}
      </Badge>
    );
  }
  return (
    <Badge variant="info">{t(QUEUE_LABEL[queue ?? "all"]) ?? t("applicationDialog_open")}</Badge>
  );
}

/**
 * The facts a bench checks first, always the same ones: when it is due, the objection,
 * the next hearing, its number, and who filed it when.
 */
function Facts({ app, on }: { app: LifecycleApplication; on: string }) {
  /* Beside the paper the column is narrow: each term sits over its value. */
  const row = "gap-y-1 sm:grid-cols-1";
  const t = useTranslations();
  const queue = queueOf(app, on);
  const closed = queue === "closed" || queue === "archive";
  const line = statusLine(app, on);
  const hearing = nextHearingOf(app, on);
  const number = app.applicationNumber ?? app.temporaryId;
  const due = closed
    ? (app.decisionLabel ?? line.word)
    : app.review
      ? t("applicationDialog_reviewByShortDate", { shortDate: shortDate(app.review.dueOn) })
      : app.decide
        ? t("applicationDialog_listedForShortDate", { shortDate: shortDate(app.decide.dueOn) })
        : "—";
  return (
    <>
      <ReviewRow
        className={row}
        term={closed ? t("applicationDialog_outcome") : t("applicationDialog_due")}
      >
        <span className="flex flex-wrap items-center gap-2">
          {due}
          {!closed && line.due === "overdue" ? (
            <Badge variant="destructive">{t("applicationDialog_overdue")}</Badge>
          ) : null}
          {!closed && line.due === "today" ? (
            <Badge variant="warning">{t("applicationDialog_dueToday")}</Badge>
          ) : null}
        </span>
      </ReviewRow>
      <ReviewRow className={row} term={t("applicationDialog_objection")}>
        {objectionLine(app, on)}
      </ReviewRow>
      <ReviewRow className={row} term={t("applicationDialog_nextHearing")}>
        {hearing ? shortDate(hearing) : t("applicationDialog_noneListed")}
      </ReviewRow>
      <ReviewRow
        className={row}
        term={
          app.applicationNumber
            ? t("applicationDialog_applicationNo")
            : t("applicationDialog_temporaryNo")
        }
      >
        {number ? (
          <Identifier
            value={number}
            label={
              app.applicationNumber
                ? t("applicationDialog_applicationNumber")
                : t("applicationDialog_temporaryNumber")
            }
          />
        ) : (
          "—"
        )}
      </ReviewRow>
      <ReviewRow className={row} term={t("applicationDialog_filed")}>
        {t("applicationDialog_formatCaseDateByValueFor", {
          formatCaseDate: formatCaseDate(app.submittedOn ?? app.createdOn),
          value: app.raisedBy ?? app.createdByName,
          side: app.side,
        })}
      </ReviewRow>
    </>
  );
}

/** An order passed on the application, set as paper, as the application is. */
function OrderPaper({
  court,
  caseNumber,
  matter,
  id,
  title,
  text,
  signedOn,
}: {
  court: string;
  caseNumber?: string;
  matter: string;
  id: string;
  title?: string;
  text: string;
  signedOn: string;
}) {
  const t = useTranslations();
  return (
    <article className="flex flex-col gap-6 rounded-md bg-paper p-6 text-paper-foreground">
      <header className="flex flex-col gap-2 text-center">
        <p className="text-body font-semibold">{court}</p>
        {caseNumber ? (
          <p className="text-body font-semibold">
            {t("applicationDialog_caseNoCaseNumber", { caseNumber })}
          </p>
        ) : null}
        <p className="text-body font-semibold">{matter}</p>
        <p className="text-body-compact text-paper-muted-foreground">
          {t("applicationDialog_orderIdFormatCaseDate", {
            id,
            formatCaseDate: formatCaseDate(signedOn),
          })}
        </p>
      </header>
      {title ? <h3 className="text-center text-body font-semibold">{title}</h3> : null}
      <p className="text-body whitespace-pre-wrap">
        {text.trim() || t("applicationDialog_theOrdersWordsWereNotRecorded")}
      </p>
      <footer className="flex flex-col items-end gap-2">
        <p className="text-body-compact text-paper-muted-foreground">
          {t("applicationDialog_signedByTheJudicialMagistrateOf", {
            formatCaseDate: formatCaseDate(signedOn),
          })}
        </p>
      </footer>
    </article>
  );
}

/** An objection whose filing carries only its grounds. */
function ObjectionPaper({ objection, court }: { objection: LifecycleApplication; court: string }) {
  const t = useTranslations();
  const reason = decodeDraft(objection.form).applicationDetails.text.trim();
  return (
    <article className="flex flex-col gap-6 rounded-md bg-paper p-6 text-paper-foreground">
      <header className="flex flex-col gap-2 text-center">
        <p className="text-body font-semibold">{court}</p>
        <p className="text-body font-semibold">{causeTitleOf(objection)}</p>
        <p className="text-body-compact text-paper-muted-foreground">
          {t("applicationDialog_receivedFormatCaseDate", {
            formatCaseDate: formatCaseDate(objection.submittedOn ?? objection.createdOn),
          })}
        </p>
      </header>
      <h3 className="text-center text-body font-semibold">
        {t("applicationDialog_objectionOnBehalfOfTheSide", { side: objection.side })}
      </h3>
      <p className="text-body whitespace-pre-wrap">
        {reason || t("applicationDialog_noGroundsWereEntered")}
      </p>
      <footer className="flex flex-col items-end gap-2">
        <p className="text-body-compact text-paper-muted-foreground">
          {t("applicationDialog_filedByValue", {
            value: objection.raisedBy ?? objection.createdByName,
          })}
        </p>
      </footer>
    </article>
  );
}

/** The Objection tab when there is no objection to read: why, in a line. */
function NoObjection({ app, on }: { app: LifecycleApplication; on: string }) {
  const t = useTranslations();
  const other = app.side === "complainant" ? "accused" : "complainant";
  const text = !app.objectionsInvited
    ? t("applicationDialog_objectionsWereNotCalledForThe", { other })
    : app.objectionDueBy && app.objectionDueBy >= on
      ? t("applicationDialog_noObjectionYetTheOtherMay", {
          other,
          formatCaseDate: formatCaseDate(app.objectionDueBy),
        })
      : `No objection was received from the ${other}${
          app.objectionDueBy ? ` by ${formatCaseDate(app.objectionDueBy)}` : ""
        }.`;
  return <p className="p-6 text-body text-muted-foreground">{text}</p>;
}
