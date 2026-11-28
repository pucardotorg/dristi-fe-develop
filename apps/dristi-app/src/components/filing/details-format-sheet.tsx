"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
import { DetailFieldMenu } from "@/components/filing/detail-field-menu";
import { RichTextEditor, type RichTextEditorHandle } from "@/components/filing/rich-text-editor";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { translateText } from "@/i18n/translate-text";
import { DETAIL_FIELD_GROUPS, bracketsIn } from "@/lib/filing/detail-fields";
import {
  FILER_WRITES,
  formatProblems,
  mappedByHand,
  mappedField,
  removeDetailsFormat,
  saveDetailsFormat,
  type DetailsFormat,
} from "@/lib/filing/details-formats";
import { getStep } from "@/lib/filing/steps";
import { cn } from "@/lib/utils";

/** What the panel is open on: a saved template, or a new one not saved yet. */
export type FormatEditing = { format: DetailsFormat; isNew: boolean };

type DetailsFormatSheetProps = {
  editing: FormatEditing | null;
  onClose: () => void;
  /** Open an unsaved copy of this template in the panel. */
  onDuplicate: (format: DetailsFormat) => void;
};

/**
 * Edit a template in a panel on the right, over the list (fix list A8, direction 1).
 * Nothing saves until Save, so Cancel leaves the template as it was. An entry window:
 * a click outside does not close it.
 */
export function DetailsFormatSheet({ editing, onClose, onDuplicate }: DetailsFormatSheetProps) {
  const t = useTranslations();
  return (
    <Sheet open={editing !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent
        className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
        aria-describedby={undefined}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <SheetHeader className="border-b border-hairline px-6 py-5">
          <SheetTitle>
            {editing?.isNew
              ? t("detailsFormatSheet_newTemplate")
              : t("detailsFormatSheet_editTemplate")}
          </SheetTitle>
        </SheetHeader>
        {editing ? (
          <FormatForm
            key={editing.format.id}
            editing={editing}
            onClose={onClose}
            onDuplicate={onDuplicate}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

/* Mounts with each template, so the panel opens on it as it is saved. */
function FormatForm({
  editing,
  onClose,
  onDuplicate,
}: {
  editing: FormatEditing;
  onClose: () => void;
  onDuplicate: (format: DetailsFormat) => void;
}) {
  const t = useTranslations();
  const editor = React.useRef<RichTextEditorHandle>(null);
  const [draft, setDraft] = React.useState(editing.format);
  const [tried, setTried] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const problems = tried ? formatProblems(draft) : [];
  const update = (patch: Partial<DetailsFormat>) => setDraft((now) => ({ ...now, ...patch }));

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (formatProblems(draft).length > 0) return;
    saveDetailsFormat(draft);
    notify.success(t("detailsFormatSheet_templateSaved"));
    onClose();
  }

  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
        <Field data-invalid={problems.includes("nameMissing")}>
          <FieldLabel htmlFor="format-name">{t("detailsFormatSheet_name")}</FieldLabel>
          <Input
            id="format-name"
            value={draft.name}
            onChange={(event) => update({ name: event.target.value })}
          />
          {problems.includes("nameMissing") ? (
            <FieldError>{t("detailsFormatSheet_enterAName")}</FieldError>
          ) : null}
        </Field>

        <div className="flex items-start gap-3">
          <Switch
            id="format-default"
            checked={Boolean(draft.isDefault)}
            onCheckedChange={(on) => update({ isDefault: on })}
          />
          <div className="flex flex-col gap-0.5">
            <Label htmlFor="format-default" className="text-body-compact font-medium">
              {t("detailsFormatSheet_useAsTheDefault")}
            </Label>
            <p className="text-caption text-muted-foreground">
              {t("detailsFormatSheet_defaultExplained")}
            </p>
          </div>
        </div>

        <Field data-invalid={problems.includes("textMissing")}>
          <FieldLabel>{t("detailsFormatSheet_text")}</FieldLabel>
          <RichTextEditor
            value={draft.html}
            onChange={(html) => update({ html })}
            ariaLabel={t("detailsFormatSheet_text")}
            placeholder={t("detailsFormatSheet_textPlaceholder")}
            minHeightClassName="min-h-64"
            handleRef={editor}
            toolbarEnd={
              <DetailFieldMenu
                label={t("detailsFormatSheet_insertVariable")}
                onPick={(field) => editor.current?.insertText(`[${field.name}]`)}
                describe={(field) => getStep(field.step).title}
              />
            }
          />
          <FieldDescription>{t("detailsFormatSheet_textHint")}</FieldDescription>
          {problems.includes("textMissing") ? (
            <FieldError>{t("detailsFormatSheet_writeTheText")}</FieldError>
          ) : null}
        </Field>

        <section className="flex flex-col gap-2">
          <Label className="text-body-compact font-medium">
            {t("detailsFormatSheet_variables")}
          </Label>
          <p className="text-caption text-muted-foreground">
            {t("detailsFormatSheet_variablesHint")}
          </p>
          <VariableMappings
            format={draft}
            onMap={(variable, mapping) =>
              update({ mappings: { ...draft.mappings, [variable]: mapping } })
            }
          />
        </section>
      </div>

      <SheetFooter className="mt-0 flex-row flex-wrap items-center gap-2 border-t border-hairline bg-surface-sunken px-6 py-4">
        {editing.isNew ? null : (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive hover:bg-destructive-muted"
            onClick={() => setConfirmDelete(true)}
          >
            {t("detailsFormatSheet_delete")}
          </Button>
        )}
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          {editing.isNew ? null : (
            <Button type="button" variant="outline" onClick={() => onDuplicate(draft)}>
              {t("detailsFormatSheet_duplicate")}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common_cancel")}
          </Button>
          <Button type="submit">{t("detailsFormatSheet_save")}</Button>
        </div>
      </SheetFooter>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("detailsFormatSheet_deleteName", { name: editing.format.name })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("detailsFormatSheet_deleteKeepsFilings")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common_cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                removeDetailsFormat(editing.format.id);
                notify.success(t("detailsFormatSheet_templateDeleted"));
                onClose();
              }}
            >
              {t("detailsFormatSheet_delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}

function Dot({ filled }: { filled: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-2 shrink-0 rounded-full",
        filled ? "bg-success-muted-foreground" : "bg-warning-muted-foreground",
      )}
    />
  );
}

/** Each variable in the text, and the field it is filled with. */
function VariableMappings({
  format,
  onMap,
}: {
  format: DetailsFormat;
  onMap: (variable: string, mapping: string) => void;
}) {
  const t = useTranslations();
  const variables = bracketsIn(format.html);

  if (!variables.length) {
    return (
      <p className="rounded-lg border border-dashed border-hairline p-4 text-center text-body-compact text-muted-foreground">
        {t("detailsFormatSheet_noVariables")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-3 text-caption text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Dot filled />
          {t("detailsFormatSheet_filledFromTheForm")}
        </span>
        <span className="flex items-center gap-1.5">
          <Dot filled={false} />
          {t("detailsFormatSheet_filerWrites")}
        </span>
      </div>
      {variables.map((variable) => {
        const field = mappedField(format, variable);
        const byName = field && !mappedByHand(format, variable);
        return (
          <div
            key={variable}
            className="flex flex-col gap-2 rounded-md border border-hairline bg-card px-3 py-2 sm:flex-row sm:items-center"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Dot filled={Boolean(field)} />
              <span className="min-w-0 font-mono text-caption font-medium break-words">
                {variable}
              </span>
              {byName ? (
                <span className="shrink-0 text-caption text-muted-foreground">
                  {t("detailsFormatSheet_matchedByName")}
                </span>
              ) : null}
            </div>
            <Select
              value={field?.name ?? FILER_WRITES}
              onValueChange={(mapping) => onMap(variable, mapping)}
            >
              <SelectTrigger
                className="w-full sm:w-56"
                aria-label={t("detailsFormatSheet_whatFillsVariable", { variable })}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={FILER_WRITES}>{t("detailsFormatSheet_filerWrites")}</SelectItem>
                <SelectSeparator />
                {DETAIL_FIELD_GROUPS.map((group) => (
                  <SelectGroup key={group.label}>
                    <SelectLabel>{translateText(t, group.label)}</SelectLabel>
                    {group.fields.map((f) => (
                      <SelectItem key={f.name} value={f.name}>
                        {f.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>
        );
      })}
    </div>
  );
}
