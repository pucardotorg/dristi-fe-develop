"use client";

import * as React from "react";
import { CheckIcon, CircleIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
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
import {
  PASSWORD_MIN_LENGTH,
  passwordProblems,
  type PasswordProblem,
} from "@/lib/citizen-settings/account";
import { todayIso } from "@/lib/filing/format";
import { cn } from "@/lib/utils";

import { useCitizenAccountSettings, useCitizenProfile } from "./use-citizen-account-settings";

type CitizenSettingsPasswordDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** A first password asks for no current one: until now the account signed in by OTP. */
  hasPassword: boolean;
};

/**
 * Set or change the password. The rules show as the new password is typed; every
 * problem shows on Save. Sign-in accepts any password in this prototype, so the current
 * one is asked for and not checked. An entry window: a click outside does not close it.
 */
export function CitizenSettingsPasswordDialog({
  open,
  onOpenChange,
  hasPassword,
}: CitizenSettingsPasswordDialogProps) {
  const t = useTranslations();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-md"
        aria-describedby={undefined}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>
            {hasPassword
              ? t("citizenSettingsPasswordDialog_changePassword")
              : t("citizenSettingsPasswordDialog_setAPassword")}
          </DialogTitle>
        </DialogHeader>
        <PasswordForm hasPassword={hasPassword} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function PasswordForm({ hasPassword, onDone }: { hasPassword: boolean; onDone: () => void }) {
  const t = useTranslations();
  const profile = useCitizenProfile();
  const [, update] = useCitizenAccountSettings();
  const [input, setInput] = React.useState({ current: "", next: "", confirm: "" });
  const [tried, setTried] = React.useState(false);
  const problems = passwordProblems(input, profile, hasPassword);
  const shown = (problem: PasswordProblem) => tried && problems.includes(problem);
  const typed = Boolean(input.next);

  /* The rules a new password is held to (REG-40–44), ticked as they are met. */
  const rules: { met: boolean; label: string }[] = [
    {
      met: input.next.length >= PASSWORD_MIN_LENGTH,
      label: t("citizenSettingsPasswordDialog_atLeastCountCharacters", {
        count: String(PASSWORD_MIN_LENGTH),
      }),
    },
    {
      met:
        typed &&
        !problems.includes("hasMobile") &&
        !problems.includes("hasName") &&
        !problems.includes("hasEmail"),
      label: t("citizenSettingsPasswordDialog_notYourMobileNameOrEmail"),
    },
  ];

  const nextError = shown("tooShort")
    ? t("citizenSettingsPasswordDialog_useAtLeastCountCharacters", {
        count: String(PASSWORD_MIN_LENGTH),
      })
    : shown("hasMobile")
      ? t("citizenSettingsPasswordDialog_leaveYourMobileNumberOut")
      : shown("hasName")
        ? t("citizenSettingsPasswordDialog_leaveYourNameOut")
        : shown("hasEmail")
          ? t("citizenSettingsPasswordDialog_leaveYourEmailOut")
          : shown("sameAsCurrent")
            ? t("citizenSettingsPasswordDialog_chooseADifferentPassword")
            : null;

  function set(field: keyof typeof input) {
    return (event: React.ChangeEvent<HTMLInputElement>) =>
      setInput((current) => ({ ...current, [field]: event.target.value }));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (problems.length > 0) return;
    update((settings) => ({ ...settings, passwordSetOn: todayIso() }));
    notify.success(
      hasPassword
        ? t("citizenSettingsPasswordDialog_passwordChanged")
        : t("citizenSettingsPasswordDialog_passwordSet"),
    );
    onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {hasPassword ? (
        <Field data-invalid={shown("currentMissing")}>
          <FieldLabel>{t("citizenSettingsPasswordDialog_currentPassword")}</FieldLabel>
          <Input
            type="password"
            autoComplete="current-password"
            value={input.current}
            onChange={set("current")}
          />
          {shown("currentMissing") ? (
            <FieldError>{t("citizenSettingsPasswordDialog_enterYourCurrentPassword")}</FieldError>
          ) : null}
        </Field>
      ) : null}
      <Field data-invalid={Boolean(nextError)}>
        <FieldLabel>{t("citizenSettingsPasswordDialog_newPassword")}</FieldLabel>
        <Input
          type="password"
          autoComplete="new-password"
          value={input.next}
          onChange={set("next")}
        />
        <ul className="flex flex-col gap-1" aria-label={t("citizenSettingsPasswordDialog_rules")}>
          {rules.map((rule) => (
            <li
              key={rule.label}
              className={cn(
                "flex items-center gap-2 text-caption",
                rule.met ? "text-success" : "text-muted-foreground",
              )}
            >
              {rule.met ? (
                <CheckIcon aria-hidden className="size-3.5" />
              ) : (
                <CircleIcon aria-hidden className="size-3.5" />
              )}
              {rule.label}
              <span className="sr-only">
                {rule.met
                  ? t("citizenSettingsPasswordDialog_met")
                  : t("citizenSettingsPasswordDialog_notMetYet")}
              </span>
            </li>
          ))}
        </ul>
        {nextError ? <FieldError>{nextError}</FieldError> : null}
      </Field>
      <Field data-invalid={shown("mismatch")}>
        <FieldLabel>{t("citizenSettingsPasswordDialog_confirmNewPassword")}</FieldLabel>
        <Input
          type="password"
          autoComplete="new-password"
          value={input.confirm}
          onChange={set("confirm")}
        />
        {shown("mismatch") ? (
          <FieldError>{t("citizenSettingsPasswordDialog_thePasswordsDoNotMatch")}</FieldError>
        ) : null}
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("common_cancel")}
        </Button>
        <Button type="submit">{t("citizenSettingsPasswordDialog_savePassword")}</Button>
      </DialogFooter>
    </form>
  );
}
