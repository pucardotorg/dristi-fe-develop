"use client";

import * as React from "react";
import { CheckIcon, CircleIcon, UnplugIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { FlowStepper } from "@/components/cases/flow-stepper";
import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
import {
  notify,
  StatusFieldControl,
  StatusFieldError,
  StatusLine,
  useRefusal,
} from "@/components/feedback";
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
import { Spinner } from "@/components/ui/spinner";
import { useCheckCurrentPassword } from "@/lib/court-settings/use-check-current-password";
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
 * Change password, in two steps (stakeholder review C4, owner's pick 9 Dec 2026): the
 * current password is checked first, so a wrong one is said straight away, then the new
 * one is set. The rules show as the new password is typed; every problem shows on Save.
 * An entry window: a click outside does not close it.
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
        <PasswordSteps account={account} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

type Account = { username: string; name: string };

/* Mounts with the window, so every opening starts at the current password again. */
function PasswordSteps({ account, onDone }: { account: Account; onDone: () => void }) {
  const t = useTranslations();
  /* The current password, once checked: the second step needs it for “not the same”. */
  const [checked, setChecked] = React.useState<string | null>(null);
  return (
    <>
      <FlowStepper
        steps={[
          { step: 1, title: t("courtSettingsPasswordDialog_stepCurrentPassword") },
          { step: 2, title: t("courtSettingsPasswordDialog_stepNewPassword") },
        ]}
        current={checked === null ? 1 : 2}
        label={t("courtSettingsPasswordDialog_steps")}
      />
      {checked === null ? (
        <CurrentStep onChecked={setChecked} onCancel={onDone} />
      ) : (
        <PasswordForm account={account} current={checked} onDone={onDone} />
      )}
    </>
  );
}

function CurrentStep({
  onChecked,
  onCancel,
}: {
  onChecked: (current: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations();
  const check = useCheckCurrentPassword();
  const [current, setCurrent] = React.useState("");
  const [refused, setRefused] = React.useState<"missing" | "wrong" | null>(null);
  const [problem, setProblem] = React.useState<"not-connected" | "failed" | null>(null);
  const [checking, setChecking] = React.useState(false);
  const { attempt, refuse, reset } = useRefusal();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem(null);
    if (!current) {
      setRefused("missing");
      refuse();
      return;
    }
    setChecking(true);
    const result = await check(current);
    setChecking(false);
    if (result === "right") {
      onChecked(current);
      return;
    }
    if (result === "wrong") {
      setRefused("wrong");
      refuse();
      return;
    }
    setProblem(result);
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field data-invalid={refused !== null}>
        <FieldLabel>{t("courtSettingsPasswordDialog_currentPassword")}</FieldLabel>
        <StatusFieldControl attempt={attempt}>
          <Input
            type="password"
            autoComplete="current-password"
            autoFocus
            aria-invalid={refused !== null}
            value={current}
            onChange={(event) => {
              setCurrent(event.target.value);
              setRefused(null);
              reset();
            }}
          />
        </StatusFieldControl>
        {refused ? (
          <StatusFieldError attempt={attempt}>
            {refused === "missing"
              ? t("courtSettingsPasswordDialog_enterYourCurrentPassword")
              : t("courtSettingsPasswordDialog_notYourCurrentPassword")}
          </StatusFieldError>
        ) : null}
      </Field>
      {/* Not connected is a known state, not a failure: neutral, nothing to retry. */}
      {problem === "not-connected" ? (
        <StatusLine tone="neutral" icon={UnplugIcon}>
          {t("courtSettingsPasswordDialog_checkNotConnected")}
        </StatusLine>
      ) : problem === "failed" ? (
        <StatusLine tone="error">{t("courtSettingsPasswordDialog_checkFailed")}</StatusLine>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("common_cancel")}
        </Button>
        <Button type="submit" disabled={checking}>
          {checking ? <Spinner aria-hidden /> : null}
          {t("courtSettingsPasswordDialog_continue")}
        </Button>
      </DialogFooter>
    </form>
  );
}

function PasswordForm({
  account,
  current,
  onDone,
}: {
  account: Account;
  /** The current password, checked in the first step. */
  current: string;
  onDone: () => void;
}) {
  const t = useTranslations();
  const [, update] = useCourtAccountSettings();
  const [input, setInput] = React.useState({ current, next: "", confirm: "" });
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
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field data-invalid={Boolean(nextError)}>
        <FieldLabel>{t("courtSettingsPasswordDialog_newPassword")}</FieldLabel>
        <Input
          type="password"
          autoComplete="new-password"
          autoFocus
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
