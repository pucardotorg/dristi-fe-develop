"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { ArrangeDocuments } from "@/components/cases/arrange-documents";
import { DiscardQuestion, useDiscardGuard } from "@/components/chrome/discard-guard";
import { FlowDialogContent } from "@/components/chrome/flow-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * The step before the order, shared by Mark as evidence and Mark witness: what is being
 * numbered and the series it goes in. It gives no number and shows none, since only the
 * order does, once it is signed (evidence-marking `EVM-03`, `EVM-21`).
 */
export function NumberingDialog({
  title,
  description,
  documents,
  legend,
  missing,
  options,
  unavailable,
  onClose,
  onContinue,
}: {
  title: string;
  description: string;
  /** Several documents, arranged before they are numbered (`EVM-14`). */
  documents?: readonly { id: string; name: string }[];
  legend: string;
  /** Said when Continue is pressed with no series chosen. */
  missing: string;
  options: readonly { id: string; label: string }[];
  /** Why the numbers can't be given now, in place of the choice. */
  unavailable?: string;
  onClose: () => void;
  onContinue: (series: string, documentIds: string[]) => void;
}) {
  const t = useTranslations();
  /* With one series there is nothing to choose, so it is not asked. */
  const only = options.length === 1 ? options[0].id : "";
  const [chosen, setChosen] = React.useState("");
  const [error, setError] = React.useState<string | undefined>(undefined);
  const asked = documents?.map((document) => document.id) ?? [];
  const [arranged, setArranged] = React.useState(asked);
  const [open, setOpen] = React.useState(true);
  const arrangeId = React.useId();
  const seriesId = React.useId();
  const seriesErrorId = React.useId();
  const series = chosen || only;
  const close = () => setOpen(false);
  /* A choice made is an entry: Cancel or Escape asks first; a click outside does nothing. */
  const guard = useDiscardGuard(chosen !== "" || arranged.join() !== asked.join(), close);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <FlowDialogContent
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
        {...guard.contentProps}
        {...guard.outsideProps}
        /* Unmounted only once it has faded out, so what was open stays drawn. */
        onAnimationEnd={(event) => {
          if (!open && event.target === event.currentTarget) onClose();
        }}
      >
        <DialogHeader className="shrink-0 border-b border-hairline px-6 py-4 pr-12 text-left">
          <DialogTitle className="text-title-s font-semibold text-balance">{title}</DialogTitle>
          <DialogDescription className="text-body-compact text-pretty">
            {description}
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 py-6">
          {unavailable ? (
            <p className="text-body-compact text-muted-foreground" role="status">
              {unavailable}
            </p>
          ) : (
            <>
              {documents && documents.length > 1 ? (
                <div className="flex min-w-0 flex-col gap-2">
                  <h3 id={arrangeId} className="text-body font-medium">
                    {t("numberingDialog_arrange")}
                  </h3>
                  <ArrangeDocuments
                    labelledBy={arrangeId}
                    documents={arranged.flatMap(
                      (id) => documents.find((document) => document.id === id) ?? [],
                    )}
                    onChange={setArranged}
                  />
                </div>
              ) : null}
              {only ? null : (
                /* A dropdown, as in the order's own item: a state can give every numbered
                   witness a series, so the list has no set length (`EVM-10`). */
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor={seriesId} className="text-body font-medium">
                    {legend}
                  </FieldLabel>
                  <Select
                    value={series}
                    onValueChange={(value) => {
                      setChosen(value);
                      setError(undefined);
                    }}
                  >
                    <SelectTrigger
                      id={seriesId}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? seriesErrorId : undefined}
                      className="w-full min-w-0"
                    >
                      <SelectValue placeholder={t("orderItemFields_chooseOne")} />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {options.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {error ? <FieldError id={seriesErrorId}>{error}</FieldError> : null}
                </Field>
              )}
              <p className="text-body-compact text-muted-foreground">
                {t("numberingDialog_givenWhenSigned")}
              </p>
            </>
          )}
        </div>
        <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-hairline bg-surface-sunken px-6 py-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={guard.close}>
            {t("common_cancel")}
          </Button>
          <Button
            type="button"
            disabled={Boolean(unavailable)}
            onClick={() => {
              if (series) return onContinue(series, arranged);
              setError(missing);
              document.getElementById(seriesId)?.focus();
            }}
          >
            {t("numberingDialog_continueToOrder")}
          </Button>
        </footer>
        <DiscardQuestion guard={guard} />
      </FlowDialogContent>
    </Dialog>
  );
}
