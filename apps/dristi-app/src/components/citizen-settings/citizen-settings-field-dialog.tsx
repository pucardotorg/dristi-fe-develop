"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type CitizenSettingsFieldDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  label: string;
  initial: string;
  type?: "text" | "email";
  autoComplete?: string;
  /** What is wrong with the value, said under the field, or null to save it. */
  problem: (value: string) => string | null;
  onSave: (value: string) => void;
};

/**
 * One detail changed in a window of its own: the name, the email. The problem shows on
 * Save, not while typing. An entry window: a click outside does not close it.
 */
export function CitizenSettingsFieldDialog({
  open,
  onOpenChange,
  title,
  ...form
}: CitizenSettingsFieldDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-md"
        aria-describedby={undefined}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <FieldForm {...form} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

type FieldFormProps = Omit<CitizenSettingsFieldDialogProps, "open" | "onOpenChange" | "title"> & {
  onDone: () => void;
};

function FieldForm({
  label,
  initial,
  type = "text",
  autoComplete,
  problem,
  onSave,
  onDone,
}: FieldFormProps) {
  const t = useTranslations();
  const [value, setValue] = React.useState(initial);
  const [tried, setTried] = React.useState(false);
  const error = tried ? problem(value) : null;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (problem(value)) return;
    onSave(value.trim());
    onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <Field data-invalid={Boolean(error)}>
        <FieldLabel>{label}</FieldLabel>
        <Input
          type={type}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        {error ? <FieldError>{error}</FieldError> : null}
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("common_cancel")}
        </Button>
        <Button type="submit">{t("common_save")}</Button>
      </DialogFooter>
    </form>
  );
}
