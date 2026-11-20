"use client";

import * as React from "react";
import { CheckIcon, CircleIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
import { notify } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
} from "@/lib/employee/court-account-settings";
import { todayIsoDay } from "@/lib/employee/sign-process";
import { cn } from "@/lib/utils";

type CourtSettingsPasswordDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: { username: string; name: string };
};

/**
 * Change password. The rules show as the new password is typed; every problem shows on
 * Save. Sign-in accepts any password in this prototype, so the current one is asked for
 * and not checked. An entry window: a click outside does not close it.
 */
export function CourtSettingsPasswordDialog({
  open,
  onOpenChange,
  account,
}: CourtSettingsPasswordDialogProps) {
  const t = useTranslations();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t("courtSettingsPasswordDialog_changePassword")}</DialogTitle>
          <DialogDescription>
            {t("courtSettingsPasswordDialog_youSignInWithThisPassword")}
          </DialogDescription>
        </DialogHeader>
        <PasswordForm account={account} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function PasswordForm({
  account,
  onDone,
}: {
  account: { username: string; name: string };
  onDone: () => void;
}) {
  const t = useTranslations();
  const [, update] = useCourtAccountSettings();
  const [input, setInput] = React.useState({ current: "", next: "", confirm: "" });
  const [tried, setTried] = React.useState(false);
  const problems = passwordProblems(input, account);
  const shown = (problem: PasswordProblem) => tried && problems.includes(problem);

  /* The rules a new password is held to, ticked as they are met. */
  const rules: { met: boolean; label: string }[] = [
    {
      met: input.next.length >= PASSWORD_MIN_LENGTH,
      label: t("courtSettingsPasswordDialog_atLeastCountCharacters", {
        count: String(PASSWORD_MIN_LENGTH),
      }),
    },
    {
      met: Boolean(input.next) && !problems.includes("hasUsername"),
      label: t("courtSettingsPasswordDialog_notYourUsername"),
    },
    {
      met: Boolean(input.next) && !problems.includes("hasName"),
      label: t("courtSettingsPasswordDialog_notYourName"),
    },
  ];

  const nextError = shown("tooShort")
    ? t("courtSettingsPasswordDialog_useAtLeastCountCharacters", {
        count: String(PASSWORD_MIN_LENGTH),
      })
    : shown("hasUsername")
      ? t("courtSettingsPasswordDialog_leaveYourUsernameOut")
      : shown("hasName")
        ? t("courtSettingsPasswordDialog_leaveYourNameOut")
        : shown("sameAsCurrent")
          ? t("courtSettingsPasswordDialog_chooseADifferentPassword")
          : null;

  function set(field: keyof typeof input) {
    return (event: React.ChangeEvent<HTMLInputElement>) =>
      setInput((current) => ({ ...current, [field]: event.target.value }));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (problems.length > 0) return;
    update((settings) => ({ ...settings, passwordChangedOn: todayIsoDay() }));
    notify.success(t("courtSettingsPasswordDialog_passwordChanged"));
    onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <Field data-invalid={shown("currentMissing")}>
        <FieldLabel>{t("courtSettingsPasswordDialog_currentPassword")}</FieldLabel>
        <Input
          type="password"
          autoComplete="current-password"
          value={input.current}
          onChange={set("current")}
        />
        {shown("currentMissing") ? (
          <FieldError>{t("courtSettingsPasswordDialog_enterYourCurrentPassword")}</FieldError>
        ) : null}
      </Field>
      <Field data-invalid={Boolean(nextError)}>
        <FieldLabel>{t("courtSettingsPasswordDialog_newPassword")}</FieldLabel>
        <Input
          type="password"
          autoComplete="new-password"
          value={input.next}
          onChange={set("next")}
        />
        <ul className="flex flex-col gap-1" aria-label={t("courtSettingsPasswordDialog_rules")}>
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
                  ? t("courtSettingsPasswordDialog_met")
                  : t("courtSettingsPasswordDialog_notMetYet")}
              </span>
            </li>
          ))}
        </ul>
        {nextError ? <FieldError>{nextError}</FieldError> : null}
      </Field>
      <Field data-invalid={shown("mismatch")}>
        <FieldLabel>{t("courtSettingsPasswordDialog_confirmNewPassword")}</FieldLabel>
        <Input
          type="password"
          autoComplete="new-password"
          value={input.confirm}
          onChange={set("confirm")}
        />
        {shown("mismatch") ? (
          <FieldError>{t("courtSettingsPasswordDialog_thePasswordsDoNotMatch")}</FieldError>
        ) : null}
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("common_cancel")}
        </Button>
        <Button type="submit">{t("courtSettingsPasswordDialog_savePassword")}</Button>
      </DialogFooter>
    </form>
  );
}
