"use client";

import * as React from "react";

import { ChromeDialogContent } from "@/components/chrome/app-chrome";
import { DiscardQuestion, useDiscardGuard } from "@/components/chrome/discard-guard";
import { StatusLine, notify } from "@/components/feedback";
import { useCaseNumber, useCourtText } from "@/components/court/court-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { UnplugIcon } from "lucide-react";

import { fileNumberLabel, isCaseFileFolder, type CaseFileNode } from "@/lib/cases/case-file";
import { pickCaseFileParts } from "@/lib/cases/case-file-places";
import { buildCaseFileBundle } from "@/lib/cases/case-file-bundle";
import type { CaseRecord } from "@/lib/cases/types";
import { useCaseFileEvidence } from "@/lib/cases/use-case-file-evidence";
import { useCaseFileTree } from "@/lib/cases/use-case-file-tree";
import { useTranslations } from "next-intl";
import { translateText } from "@/i18n/translate-text";

type Format = "pdf" | "zip" | "sections";

const FORMATS: { value: Format; label: string }[] = [
  {
    value: "pdf",
    label: "downloadCaseFileDialog_fullCaseFileOnePdf",
  },
  {
    value: "zip",
    label: "downloadCaseFileDialog_fullCaseFileSeparateFiles",
  },
  {
    value: "sections",
    label: "downloadCaseFileDialog_onlySomeSections",
  },
];

/**
 * ACT-01, `case-file.md` §5. The one PDF (CFL-15) and the chosen sections and
 * sub-sections (CFL-11) are compiled in the browser (`case-file-bundle`), with the
 * numbers the case file has on screen (CFL-10, CFL-12). The ZIP (CFL-14) is not built
 * yet and only confirms the request; leaving out kinds of linked document is not offered
 * yet either.
 */
export function DownloadCaseFileDialog({
  open,
  onOpenChange,
  record,
  caseNumber,
  title,
  court,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record: CaseRecord;
  caseNumber: string;
  title: string;
  court: string;
}) {
  const t = useTranslations();
  const evidence = useCaseFileEvidence(record);
  const caseFile = useCaseFileTree(record.id, evidence.exhibitFor);
  const tree = caseFile.tree;
  const [format, setFormat] = React.useState<Format>("pdf");
  const [sections, setSections] = React.useState<string[]>([]);
  const [preparing, setPreparing] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  /* A failure belongs to the attempt that failed: a reopened window starts clean. */
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setFailed(false);
  }
  // The PDF is drawn outside the DOM, so the court text layer never reaches
  // it: re-voice for the selected state here, as the header shows them.
  const localNumber = useCaseNumber();
  const localText = useCourtText();
  const blocked =
    caseFile.status !== "ready" || (format === "sections" && sections.length === 0) || preparing;
  /* The choices outlive a close, so discarding is what puts them back. */
  const guard = useDiscardGuard(!preparing && (format !== "pdf" || sections.length > 0), () => {
    setFormat("pdf");
    setSections([]);
    onOpenChange(false);
  });

  function toggleSection(id: string, checked: boolean) {
    setFailed(false);
    setSections((current) => (checked ? [...current, id] : current.filter((item) => item !== id)));
  }

  async function download() {
    if (format === "zip") {
      notify.success(t("downloadCaseFileDialog_preparingYourDownload"), {
        description: `${caseNumber}. It will start in a moment.`,
      });
      onOpenChange(false);
      return;
    }
    setPreparing(true);
    setFailed(false);
    try {
      // Picked parts keep their case-file numbers, so the docket pages
      // still point at the same place in the tree (CFL-12).
      const parts = format === "sections" ? pickCaseFileParts(tree, sections) : tree;
      const number = localNumber(caseNumber);
      const blob = await buildCaseFileBundle(parts, {
        caseNumber: number,
        title: localText(title),
        court: localText(court),
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${number.replace(/[^\w-]+/g, "-")}-case-file.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      onOpenChange(false);
    } catch {
      /* The window is still open, so the failure is said inside it, never as a toast
         behind it (skill `feedback-states`). */
      setFailed(true);
    } finally {
      setPreparing(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ChromeDialogContent
        className="flex max-h-[calc(100dvh---spacing(12))] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
        {...guard.contentProps}
        {...guard.outsideProps}
      >
        <DialogHeader className="gap-1 border-b border-hairline px-6 py-4 text-left">
          <DialogTitle className="text-title-s font-semibold">
            {t("downloadCaseFileDialog_downloadCaseFile")}
          </DialogTitle>
          <p className="font-mono text-caption font-medium text-muted-foreground">{caseNumber}</p>
        </DialogHeader>

        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-6 py-4">
          <RadioGroup
            value={format}
            onValueChange={(value) => {
              setFormat(value as Format);
              setFailed(false);
            }}
            aria-label={t("downloadCaseFileDialog_whatToDownload")}
            className="flex flex-col gap-1"
          >
            {FORMATS.map((item) => (
              <div key={item.value} className="flex min-h-8 items-center gap-2">
                <RadioGroupItem value={item.value} id={`download-${item.value}`} />
                <Label htmlFor={`download-${item.value}`}>{translateText(t, item.label)}</Label>
              </div>
            ))}
          </RadioGroup>

          {format === "sections" ? (
            <fieldset className="flex flex-col gap-1 rounded-lg bg-surface-sunken p-3">
              <legend className="sr-only">{t("downloadCaseFileDialog_sectionsToInclude")}</legend>
              {tree.flatMap((node) => [
                <PartChoice
                  key={node.id}
                  node={node}
                  checked={sections.includes(node.id)}
                  onCheckedChange={(checked) => toggleSection(node.id, checked)}
                />,
                /* A section's sub-sections can be left out on their own (CFL-11). */
                ...(node.children ?? [])
                  .filter(isCaseFileFolder)
                  .map((part) => (
                    <PartChoice
                      key={part.id}
                      node={part}
                      nested
                      checked={sections.includes(node.id) || sections.includes(part.id)}
                      disabled={sections.includes(node.id)}
                      onCheckedChange={(checked) => toggleSection(part.id, checked)}
                    />
                  )),
              ])}
            </fieldset>
          ) : null}

          {caseFile.status === "not-connected" ? (
            <StatusLine tone="neutral" icon={UnplugIcon} still>
              {t("casesCaseFile_caseFileIsntConnectedYet")}
            </StatusLine>
          ) : caseFile.status === "error" ? (
            <StatusLine tone="error" still title={t("casesCaseFile_caseFileCouldNotBeLoaded")}>
              {t("casesCaseFile_refreshThePageToTryAgain")}
            </StatusLine>
          ) : null}

          {failed ? (
            <StatusLine tone="error" title={t("downloadCaseFileDialog_theCaseFileCouldNotBe")}>
              {t("downloadCaseFileDialog_tryAgainNothingWasDownloaded")}
            </StatusLine>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-hairline px-6 py-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={guard.close}>
            {t("common_cancel")}
          </Button>
          <Button type="button" disabled={blocked} onClick={download}>
            {preparing
              ? t("downloadCaseFileDialog_preparing")
              : t("downloadCaseFileDialog_download")}
          </Button>
        </div>
        <DiscardQuestion guard={guard} />
      </ChromeDialogContent>
    </Dialog>
  );
}

/** One section or sub-section to keep in the download, with its on-screen number. */
function PartChoice({
  node,
  nested = false,
  checked,
  disabled,
  onCheckedChange,
}: {
  node: CaseFileNode;
  nested?: boolean;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const id = `download-section-${node.id}`;
  return (
    <div
      className={
        nested ? "flex min-h-8 items-center gap-2 pl-6" : "flex min-h-8 items-center gap-2"
      }
    >
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
      <Label htmlFor={id} className="font-normal">
        <span className="tabular-nums text-muted-foreground">{fileNumberLabel(node.number)}</span>
        {node.label}
      </Label>
    </div>
  );
}
