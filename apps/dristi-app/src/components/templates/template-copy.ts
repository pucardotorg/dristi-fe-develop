import type { MessageKey } from "@/i18n/messages";
import type { CaseTypeCode } from "@/lib/cases/case-type";
import type { TemplateCaseType, TemplatePlace } from "@/lib/templates/types";

/** The words that change with the place a template is used in. */
export const PLACE_COPY: Record<
  TemplatePlace,
  {
    tab: MessageKey;
    /** How a template is used there: a fact, under the tabs. */
    hint: MessageKey;
    newButton: MessageKey;
    newTitle: MessageKey;
    editTitle: MessageKey;
    namePlaceholder: MessageKey;
    nameHint?: MessageKey;
    textPlaceholder: MessageKey;
    textHint?: MessageKey;
    empty: MessageKey;
  }
> = {
  order: {
    tab: "templates_tabOrderText",
    hint: "templates_hintOrder",
    newButton: "templates_newOrderTemplate",
    newTitle: "templates_newOrderTemplate",
    editTitle: "templates_editOrderTemplate",
    namePlaceholder: "templates_namePlaceholderOrder",
    nameHint: "templates_nameHintOrder",
    textPlaceholder: "templates_textPlaceholder",
    textHint: "templates_textHintBlanks",
    empty: "templates_emptyOrder",
  },
  statement: {
    tab: "templates_tabStatements",
    hint: "templates_hintStatement",
    newButton: "templates_newStatementTemplate",
    newTitle: "templates_newStatementTemplate",
    editTitle: "templates_editStatementTemplate",
    namePlaceholder: "templates_namePlaceholderStatement",
    nameHint: "templates_nameHintStatement",
    textPlaceholder: "templates_textPlaceholder",
    textHint: "templates_textHintQuestions",
    empty: "templates_emptyStatement",
  },
  "additional-details": {
    tab: "templates_tabAdditionalDetails",
    hint: "templates_hintAdditionalDetails",
    newButton: "templates_newTemplate",
    newTitle: "templates_newTemplate",
    editTitle: "templates_editTemplate",
    namePlaceholder: "templates_namePlaceholderAdditionalDetails",
    /* No typing shortcut in filing (templates PRD TMP-18, TMP-19): the name is what the
       filer picks from, so "Shortcut name" says how it is used here (owner, 9 Dec 2026). */
    nameHint: "templates_nameHintAdditionalDetails",
    textPlaceholder: "templates_textPlaceholder",
    textHint: "templates_textHintVariables",
    empty: "templates_emptyAdditionalDetails",
  },
};

const CASE_TYPE_ORDER: readonly TemplateCaseType[] = ["all", "s138", "pss25"];

/** The case types a template may be for: only those the running court hears (`PSS-04`). */
export function templateCaseTypes(offered: readonly CaseTypeCode[]): readonly TemplateCaseType[] {
  return CASE_TYPE_ORDER.filter((value) => value === "all" || offered.includes(value));
}

export const CASE_TYPE_LABEL: Record<TemplateCaseType, MessageKey> = {
  all: "templates_caseTypeAll",
  s138: "templates_caseTypeS138",
  pss25: "templates_caseTypePss25",
};
