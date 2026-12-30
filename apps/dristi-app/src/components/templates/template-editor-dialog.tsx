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
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { cn } from "@/lib/utils";

import { useShowsCaseType } from "@/components/cases/use-case-type-label";
import { useCourt } from "@/components/court/court-provider";
import { CASE_TYPE_LABEL, PLACE_COPY, templateCaseTypes } from "./template-copy";

type TemplateEditorDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The places a new template can be for; with more than one, the editor asks. */
  places: readonly TemplatePlace[];
  /** The template being changed; absent for a new one. */
  template?: Template;
  /** Every template, to keep names unique within the place. */
  all: readonly Template[];
  /** Ask to delete the one being changed. */
  onDelete?: (template: Template) => void;
  /** After a save went through, with the template as saved and whether it is new. */
  onSaved?: (template: Template, isNew: boolean) => void;
};

/** The variables a text holds: the `[names]` that are e-filing fields. */
function variablesIn(html: string): string[] {
  return bracketsIn(html).filter((name) => detailField(name));
}

/**
 * The template editor: name, where it applies and text, in a centred window like the
 * right part of the order screen's Templates window (Abhiram, 2026-12-01; it was a side
 * panel, and cramped). With the tabs gone, a person who writes templates for more than one
 * place says which when making one (“Used in”); an existing template keeps its place.
 * Variables only in an Additional details template for one case type (TMP-11). An entry,
 * so a click outside does nothing and closing with changes asks first.
 */
export function TemplateEditorDialog({
  open,
  onOpenChange,
  places,
  template,
  all,
  onDelete,
  onSaved,
}: TemplateEditorDialogProps) {
  const t = useTranslations();
  const { profile } = useCourt();
  const [place, setPlace] = React.useState<TemplatePlace>(template?.place ?? places[0]);
  const choosePlace = !template && places.length > 1;
  const copy = PLACE_COPY[place];
  const [name, setName] = React.useState(template?.name ?? "");
  const typeShown = useShowsCaseType();
  const [pickedCaseType, setCaseType] = React.useState<TemplateCaseType>(
    template?.caseType ?? (place === "additional-details" ? "s138" : "all"),
  );
  /* A court that names no case type never asks for one. Its Additional details are for the
     one type it hears, so they can still hold variables (TMP-11). */
  const caseType =
    typeShown || place !== "additional-details" ? pickedCaseType : profile.caseTypes[0];
  const [text, setText] = React.useState<RichTextValue>(
    template ? { html: template.html, text: template.text } : EMPTY_RICH_TEXT,
  );
  const [tried, setTried] = React.useState(false);
  const [saveFailed, setSaveFailed] = React.useState(false);
  const editor = React.useRef<RichTextEditorHandle>(null);
  const nameId = React.useId();
  const textId = React.useId();
  const caseTypeId = React.useId();
  const placeId = React.useId();

  const dirty =
    name.trim() !== (template?.name ?? "").trim() ||
    text.text.trim() !== (template?.text ?? "").trim() ||
    pickedCaseType !== (template?.caseType ?? (place === "additional-details" ? "s138" : "all")) ||
    place !== (template?.place ?? places[0]);
  const guard = useDiscardGuard(open && dirty, () => onOpenChange(false));

  const variables = place === "additional-details" ? variablesIn(text.html) : [];
  const nameError = !name.trim()
    ? t("templates_giveItAName")
    : templateNameTaken(all, place, name, template?.id, caseType)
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
      // Dated when made, so a new one leads the list (stakeholder review, 9 Dec 2026).
      ...(template ? {} : { createdAt: new Date().toISOString() }),
    };
    setSaveFailed(false);
    if (await saveTemplate(next)) {
      onOpenChange(false);
      onSaved?.(next, !template);
    } else setSaveFailed(true);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : guard.close())}>
      <DialogContent
        pinned
        aria-describedby={undefined}
        className="sm:max-w-4xl"
        {...guard.contentProps}
        {...guard.outsideProps}
      >
        <DialogHeader className="border-b border-hairline px-6 py-4">
          <DialogTitle>
            {template
              ? t(copy.editTitle)
              : choosePlace
                ? t("templates_newTemplate")
                : t(copy.newTitle)}
          </DialogTitle>
        </DialogHeader>
        <form
          id={`${nameId}-form`}
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <DialogBody className="flex flex-col gap-6">
            {/* Name and where it applies side by side, so the text gets the height. */}
            <div className={cn("grid gap-4", choosePlace ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
              <Field data-invalid={tried && nameError ? true : undefined}>
                <FieldLabel htmlFor={nameId}>{t("templates_shortcutName")}</FieldLabel>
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

              {choosePlace ? (
                <Field>
                  <FieldLabel htmlFor={placeId}>{t("templates_usedIn")}</FieldLabel>
                  <Select value={place} onValueChange={(value) => setPlace(value as TemplatePlace)}>
                    <SelectTrigger id={placeId} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {places.map((value) => (
                        <SelectItem key={value} value={value}>
                          {t(PLACE_COPY[value].tab)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              ) : null}

              {typeShown ? (
                <Field>
                  <FieldLabel htmlFor={caseTypeId}>{t("templates_appliesTo")}</FieldLabel>
                  <Select
                    value={caseType}
                    onValueChange={(value) => setCaseType(value as TemplateCaseType)}
                  >
                    <SelectTrigger id={caseTypeId} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {templateCaseTypes(profile.caseTypes).map((value) => (
                        <SelectItem key={value} value={value}>
                          {t(CASE_TYPE_LABEL[value])}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {place === "additional-details" && !canHaveVariables(caseType) ? (
                    <FieldDescription>
                      {t("templates_variablesNeedOneCaseTypeHint")}
                    </FieldDescription>
                  ) : null}
                </Field>
              ) : null}
            </div>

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
                  className="[&_[data-slot=input-group-control]]:min-h-72"
                />
              )}
              {copy.textHint ? <FieldDescription>{t(copy.textHint)}</FieldDescription> : null}
              {tried && textError ? <FieldError>{textError}</FieldError> : null}
            </Field>
            {saveFailed ? (
              <p className="text-body-compact text-destructive">{t("templates_couldNotSave")}</p>
            ) : null}
          </DialogBody>
        </form>
        <DialogFooter className="justify-between">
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
        </DialogFooter>
        <DiscardQuestion guard={guard} />
      </DialogContent>
    </Dialog>
  );
}
