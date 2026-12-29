"use client";

import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { blankContact } from "@/lib/filing/blank";
import type { Contact } from "@/lib/filing/types";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { MobileInput, TextField } from "@/components/filing/inputs";
import { RemoveButton } from "@/components/filing/repeat-lists";

/**
 * Every mobile number and email of an accused or a witness, as rows: one value holds them all,
 * so a correction's card can fix any of them, add one or take one away. The filing form lays
 * the same rows out as fields of its own.
 */
export function ContactsEditor({
  rows,
  onChange,
  idPrefix,
}: {
  rows: readonly Contact[];
  onChange: (rows: Contact[]) => void;
  idPrefix: string;
}) {
  const t = useTranslations();
  const edit = (i: number, patch: Partial<Contact>) =>
    onChange(rows.map((row, at) => (at === i ? { ...row, ...patch } : row)));
  return (
    <div className="flex flex-col gap-4">
      {rows.map((row, i) => (
        <div key={i} className="flex items-end gap-3">
          <div className="grid flex-1 gap-3 sm:grid-cols-2">
            <Field className="gap-2">
              <FieldLabel htmlFor={`${idPrefix}-mobile-${i}`} className="text-body-compact">
                {t("repeatLists_mobileNumber")}
              </FieldLabel>
              <MobileInput
                id={`${idPrefix}-mobile-${i}`}
                value={row.mobile}
                onChange={(mobile) => edit(i, { mobile })}
              />
            </Field>
            <Field className="gap-2">
              <FieldLabel htmlFor={`${idPrefix}-email-${i}`} className="text-body-compact">
                {t("repeatLists_emailAddress")}
              </FieldLabel>
              <TextField
                id={`${idPrefix}-email-${i}`}
                type="email"
                value={row.email}
                onChange={(email) => edit(i, { email })}
                placeholder="name@example.com"
                autoComplete="email"
              />
            </Field>
          </div>
          {rows.length > 1 ? (
            <RemoveButton
              label={t("repeatLists_removeContactValue", { value: String(i + 1) })}
              onClick={() => onChange(rows.filter((_, at) => at !== i))}
            />
          ) : null}
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="w-fit"
        onClick={() => onChange([...rows, blankContact()])}
      >
        <PlusIcon data-icon="inline-start" aria-hidden />
        {t("repeatLists_addAnotherContact")}
      </Button>
    </div>
  );
}
