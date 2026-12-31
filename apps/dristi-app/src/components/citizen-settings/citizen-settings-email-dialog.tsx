"use client";

import * as React from "react";
import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  StatusFieldControl,
  StatusFieldError,
  StatusLine,
  useRefusal,
} from "@/components/feedback";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { emailProblem } from "@/lib/citizen-settings/account";

import { useCitizenAccountSettings, useCitizenProfile } from "./use-citizen-account-settings";

type CitizenSettingsEmailDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * The email, in a window of its own from the pencil on the Profile card (owner, 9 Dec
 * 2026, stakeholder review A2/A3). It needs no approval, so it saves itself when the field
 * is left, and the window that goes to the court holds only what the court approves. The ×
 * in the field empties it, to remove the email. An entry window: a click outside does not
 * close it.
 */
export function CitizenSettingsEmailDialog({
  open,
  onOpenChange,
}: CitizenSettingsEmailDialogProps) {
  const t = useTranslations();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t("citizenSettingsEmailDialog_editEmail")}</DialogTitle>
        </DialogHeader>
        <EmailForm onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

/* Mounts with the window, so it opens on the email as it is now. */
function EmailForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations();
  const profile = useCitizenProfile();
  const [, update] = useCitizenAccountSettings();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [email, setEmail] = React.useState(profile.email);
  /** What the last save stored: "saved" or "removed", until the field is edited again. */
  const [savedAs, setSavedAs] = React.useState<"saved" | "removed" | null>(null);
  const [invalid, setInvalid] = React.useState(false);
  const { attempt, refuse, reset } = useRefusal();

  const value = email.trim();

  /** Saves a changed, valid address (or an empty field, which removes it). False if refused. */
  function save(): boolean {
    if (value === profile.email) return true;
    if (value !== "" && emailProblem(value)) {
      setInvalid(true);
      refuse();
      return false;
    }
    update((now) => ({ ...now, email: value }));
    setSavedAs(value === "" ? "removed" : "saved");
    return true;
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save()) onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="flex flex-col gap-2">
        <Field data-invalid={invalid}>
          <FieldLabel htmlFor="citizen-settings-email">
            {t("citizenSettingsEmailDialog_email")}
          </FieldLabel>
          <StatusFieldControl attempt={attempt}>
            <InputGroup>
              <InputGroupInput
                ref={inputRef}
                id="citizen-settings-email"
                type="email"
                autoComplete="email"
                aria-invalid={invalid}
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setSavedAs(null);
                  setInvalid(false);
                  reset();
                }}
                onBlur={() => {
                  save();
                }}
              />
              {email ? (
                <InputGroupAddon align="inline-end">
                  {/* Empties the field to remove the email (owner, 9 Dec 2026); it saves when
                      the field is left, like any other change. */}
                  <InputGroupButton
                    size="icon-xs"
                    aria-label={t("citizenSettingsEmailDialog_clearEmail")}
                    // Keep focus in the field, so clearing does not first save the old value.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setEmail("");
                      setSavedAs(null);
                      setInvalid(false);
                      reset();
                      inputRef.current?.focus();
                    }}
                  >
                    <XIcon aria-hidden />
                  </InputGroupButton>
                </InputGroupAddon>
              ) : null}
            </InputGroup>
          </StatusFieldControl>
          {invalid ? (
            <StatusFieldError attempt={attempt}>
              {t("citizenSettingsEmailDialog_enterAnEmailLikeNameExample")}
            </StatusFieldError>
          ) : null}
        </Field>
        {savedAs && !invalid ? (
          <StatusLine tone="success">
            {t(
              savedAs === "removed"
                ? "citizenSettingsEmailDialog_emailRemoved"
                : "citizenSettingsEmailDialog_emailSaved",
            )}
          </StatusLine>
        ) : null}
      </DialogBody>
      <DialogFooter>
        {/* Nothing to cancel: a change saves when the field is left. */}
        <Button type="submit">{t("citizenSettingsEmailDialog_done")}</Button>
      </DialogFooter>
    </form>
  );
}
