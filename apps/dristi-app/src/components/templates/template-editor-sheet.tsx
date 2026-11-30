"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { BracesIcon } from "lucide-react";

import { DiscardQuestion, useDiscardGuard } from "@/components/chrome/discard-guard";
import {
  EMPTY_RICH_TEXT,
  RichTextField,
  type RichTextValue,
} from "@/components/cases/rich-text-field";
import { DetailFieldMenu } from "@/components/filing/detail-field-menu";
import { RichTextEditor, type RichTextEditorHandle } from "@/components/filing/rich-text-editor";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { shapeQuestions } from "@/lib/employee/deposition-shortcuts";
import { bracketsIn, detailField } from "@/lib/filing/detail-fields";
import { getStep } from "@/lib/filing/steps";
import { saveTemplate } from "@/lib/templates/store";
import {
  canHaveVariables,
  newTemplateId,
  templateNameTaken,
  templateText,
} from "@/lib/templates/templates";
import type { Template, TemplateCaseType, TemplatePlace } from "@/lib/templates/types";

import { CASE_TYPE_LABEL, CASE_TYPE_ORDER, PLACE_COPY } from "./template-copy";

type TemplateEditorSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  place: TemplatePlace;
  /** The template being changed; absent for a new one. */
  template?: Template;
  /** Every template, to keep names unique within the place. */
  all: readonly Template[];
  /** Ask to delete the one being changed. */
  onDelete?: (template: Template) => void;
};

/** The variables a text holds: the `[names]` that are e-filing fields. */
function variablesIn(html: string): string[] {
  return bracketsIn(html).filter((name) => detailField(name));
}

/**
 * The template editor: name, case type and text, in a panel at the right. No “Used in”:
 * the tab it was opened from decides (TMP-14). Variables only in an Additional details
 * template for one case type (TMP-11). An entry, so a click outside does nothing and
 * closing with changes asks first.
 */
export function TemplateEditorSheet({
  open,
  onOpenChange,
  place,
  template,
  all,
  onDelete,
}: TemplateEditorSheetProps) {
  const t = useTranslations();
  const copy = PLACE_COPY[place];
  const [name, setName] = React.useState(template?.name ?? "");
  const [caseType, setCaseType] = React.useState<TemplateCaseType>(
    template?.caseType ?? (place === "additional-details" ? "s138" : "all"),
  );
  const [text, setText] = React.useState<RichTextValue>(
    template ? { html: template.html, text: template.text } : EMPTY_RICH_TEXT,
  );
  const [tried, setTried] = React.useState(false);
  const [saveFailed, setSaveFailed] = React.useState(false);
  const editor = React.useRef<RichTextEditorHandle>(null);
  const nameId = React.useId();
  const textId = React.useId();
  const caseTypeId = React.useId();

  const dirty =
    name.trim() !== (template?.name ?? "").trim() ||
    text.text.trim() !== (template?.text ?? "").trim() ||
    caseType !== (template?.caseType ?? (place === "additional-details" ? "s138" : "all"));
  const guard = useDiscardGuard(open && dirty, () => onOpenChange(false));

  const variables = place === "additional-details" ? variablesIn(text.html) : [];
  const nameError = !name.trim()
    ? t("templates_giveItAName")
    : templateNameTaken(all, place, name, template?.id)
      ? t("templates_nameTaken")
      : null;
  const textError = !text.text.trim()
    ? t("templates_giveItSomeText")
    : variables.length && !canHaveVariables(caseType)
      ? t("templates_variablesNeedOneCaseType")
      : null;

  async function save() {
    setTried(true);
    if (nameError || textError) return;
    const html = place === "statement" ? shapeQuestions(text.html) : text.html;
    const next: Template = {
      ...template,
      id: template?.id ?? newTemplateId(),
      place,
      name: name.trim(),
      html,
      text: templateText(html),
      caseType,
    };
    setSaveFailed(false);
    if (await saveTemplate(next)) onOpenChange(false);
    else setSaveFailed(true);
  }

  return (
    <Sheet open={open} onOpenChange={(next) => (next ? onOpenChange(true) : guard.close())}>
      <SheetContent
        side="right"
        aria-describedby={undefined}
        className="w-full gap-0 sm:max-w-xl"
        {...guard.contentProps}
        {...guard.outsideProps}
      >
        <SheetHeader className="border-b border-hairline p-6">
          <SheetTitle className="text-title-s font-semibold">
            {template ? t(copy.editTitle) : t(copy.newTitle)}
          </SheetTitle>
        </SheetHeader>
        <form
          id={`${nameId}-form`}
          className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-6"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <Field data-invalid={tried && nameError ? true : undefined}>
            <FieldLabel htmlFor={nameId}>{t("templates_name")}</FieldLabel>
            <Input
              id={nameId}
              value={name}
              placeholder={t(copy.namePlaceholder)}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={tried && nameError ? true : undefined}
            />
            {copy.nameHint ? (
              <FieldDescription>
                {t.rich(copy.nameHint, {
                  kbd: (chunks) => <kbd className="font-mono">{chunks}</kbd>,
                })}
              </FieldDescription>
            ) : null}
            {tried && nameError ? <FieldError>{nameError}</FieldError> : null}
          </Field>

          <Field>
            <FieldLabel htmlFor={caseTypeId}>{t("templates_caseType")}</FieldLabel>
            <Select
              value={caseType}
              onValueChange={(value) => setCaseType(value as TemplateCaseType)}
            >
              <SelectTrigger id={caseTypeId} className="w-full sm:w-72">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CASE_TYPE_ORDER.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(CASE_TYPE_LABEL[value])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {place === "additional-details" && !canHaveVariables(caseType) ? (
              <FieldDescription>{t("templates_variablesNeedOneCaseTypeHint")}</FieldDescription>
            ) : null}
          </Field>

          <Field data-invalid={tried && textError ? true : undefined}>
            <FieldLabel id={textId}>{t("templates_text")}</FieldLabel>
            {place === "additional-details" ? (
              <RichTextEditor
                ariaLabel={t("templates_text")}
                value={text.html}
                onChange={(html) => setText({ html, text: templateText(html) })}
                placeholder={t(copy.textPlaceholder)}
                handleRef={editor}
                toolbarEnd={
                  canHaveVariables(caseType) ? (
                    <DetailFieldMenu
                      label="templates_insertVariable"
                      onPick={(field) => editor.current?.insertText(`[${field.name}]`)}
                      describe={(field) => getStep(field.step).title}
                    />
                  ) : (
                    <Button type="button" variant="ghost" size="sm" disabled>
                      <BracesIcon data-icon="inline-start" aria-hidden />
                      {t("templates_insertVariable")}
                    </Button>
                  )
                }
              />
            ) : (
              <RichTextField
                labelId={textId}
                value={text}
                onChange={setText}
                tables={place === "order"}
                className="[&_[data-slot=input-group-control]]:min-h-64"
              />
            )}
            {copy.textHint ? <FieldDescription>{t(copy.textHint)}</FieldDescription> : null}
            {tried && textError ? <FieldError>{textError}</FieldError> : null}
          </Field>
          {saveFailed ? (
            <p className="text-body-compact text-destructive">{t("templates_couldNotSave")}</p>
          ) : null}
        </form>
        <SheetFooter className="flex-row items-center justify-between gap-2 border-t border-hairline p-6">
          {template && onDelete ? (
            <Button type="button" variant="destructive-ghost" onClick={() => onDelete(template)}>
              {t("templates_delete")}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={guard.close}>
              {t("common_cancel")}
            </Button>
            <Button type="submit" form={`${nameId}-form`}>
              {t("templates_save")}
            </Button>
          </div>
        </SheetFooter>
        <DiscardQuestion guard={guard} />
      </SheetContent>
    </Sheet>
  );
}
