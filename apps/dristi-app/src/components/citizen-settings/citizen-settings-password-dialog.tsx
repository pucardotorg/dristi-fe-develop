"use client";

import * as React from "react";
import { CheckIcon, CircleAlertIcon, CircleIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { FlowStepper } from "@/components/cases/flow-stepper";
import { notify } from "@/components/feedback";
import { MaskedOtp } from "@/components/registration/masked-otp";
import { SettingsPasswordInput } from "@/components/settings/settings-password-input";
import { useLocale } from "@/components/shell/locale";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { mobileDisplayValue } from "@/lib/cases/witnesses";
import { newPasswordProblems, otpComplete } from "@/lib/citizen-settings/account";
import { todayIso } from "@/lib/filing/format";
import { pick } from "@/lib/onboarding/content";
import { contactStep } from "@/lib/registration/content";
import { loadCommonPasswords, type PasswordRule } from "@/lib/registration/password-policy";
import { cn } from "@/lib/utils";

import { useCitizenAccountSettings, useCitizenProfile } from "./use-citizen-account-settings";

/** As sign-in and registration wait before a code can be sent again. */
const RESEND_SECONDS = 30;

type CitizenSettingsPasswordDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Changing one, or setting the first: until then the account signs in by OTP only. */
  hasPassword: boolean;
};

/**
 * Set or change the password in two steps (fix list A9, D1): a code to the mobile number
 * proves it is the owner, then the new password, on registration's rules, all of them
 * listed under the field and ticked off as they are met (D3). No current password: most people here have forgotten it. Closing the
 * window drops the check; a code is good for one change. An entry window: a click
 * outside does not close it.
 */
export function CitizenSettingsPasswordDialog({
  open,
  onOpenChange,
  hasPassword,
}: CitizenSettingsPasswordDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" onInteractOutside={(event) => event.preventDefault()}>
        <PasswordSteps hasPassword={hasPassword} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

/* Mounts with the window, so every opening starts at the code again. */
function PasswordSteps({ hasPassword, onDone }: { hasPassword: boolean; onDone: () => void }) {
  const t = useTranslations();
  const [verified, setVerified] = React.useState(false);
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {hasPassword
            ? t("citizenSettingsPasswordDialog_changePassword")
            : t("citizenSettingsPasswordDialog_setAPassword")}
        </DialogTitle>
        {/* The stepper says where they are; the words stay for screen readers. */}
        <DialogDescription className="sr-only">
          {t("citizenSettingsPasswordDialog_stepOfTwo", { step: verified ? "2" : "1" })}
        </DialogDescription>
      </DialogHeader>
      {/* The registration stepper, so the step reads at a glance (stakeholder review A6,
          9 Dec 2026). */}
      <FlowStepper
        steps={[
          { step: 1, title: t("citizenSettingsPasswordDialog_stepVerifyMobile") },
          { step: 2, title: t("citizenSettingsPasswordDialog_stepNewPassword") },
        ]}
        current={verified ? 2 : 1}
        label={t("citizenSettingsPasswordDialog_steps")}
      />
      {verified ? (
        <NewPasswordStep hasPassword={hasPassword} onDone={onDone} />
      ) : (
        <CodeStep onVerified={() => setVerified(true)} onCancel={onDone} />
      )}
    </>
  );
}

function CodeStep({ onVerified, onCancel }: { onVerified: () => void; onCancel: () => void }) {
  const t = useTranslations();
  const { locale } = useLocale();
  const profile = useCitizenProfile();
  const [sent, setSent] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [revealed, setRevealed] = React.useState(false);
  const [tried, setTried] = React.useState(false);
  const [resendIn, setResendIn] = React.useState(0);

  React.useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((left) => left - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  /* The sandbox has no SMS service: sending only opens the boxes, and any six digits
     verify (`otpComplete`). */
  function send() {
    setSent(true);
    setCode("");
    setTried(false);
    setResendIn(RESEND_SECONDS);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sent) {
      send();
      return;
    }
    setTried(true);
    if (otpComplete(code)) onVerified();
  }

  const mobile = mobileDisplayValue(profile.mobile);
  const wrong = tried && !otpComplete(code);
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      {sent ? (
        <Field data-invalid={wrong}>
          <FieldLabel>{pick(contactStep.otpLabel, locale)}</FieldLabel>
          <FieldDescription>
            {t("citizenSettingsPasswordDialog_codeSentToMobile", { mobile })}
          </FieldDescription>
          <MaskedOtp
            value={code}
            onChange={(value) => {
              setCode(value);
              setTried(false);
            }}
            revealed={revealed}
          />
          {wrong ? <FieldError>{pick(contactStep.otpError, locale)}</FieldError> : null}
          <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0"
              aria-pressed={revealed}
              onClick={() => setRevealed((value) => !value)}
            >
              {pick(revealed ? contactStep.otpHide : contactStep.otpShow, locale)}
            </Button>
            {resendIn > 0 ? (
              <p className="text-body-compact whitespace-nowrap text-muted-foreground tabular-nums">
                {pick(contactStep.otpResendIn, locale).replace("{seconds}", String(resendIn))}
              </p>
            ) : (
              <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={send}>
                {pick(contactStep.otpResend, locale)}
              </Button>
            )}
          </div>
        </Field>
      ) : (
        <p className="text-body-compact">
          {t("citizenSettingsPasswordDialog_weSendACodeToMobile", { mobile })}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("common_cancel")}
        </Button>
        <Button type="submit">
          {sent
            ? t("citizenSettingsPasswordDialog_verify")
            : t("citizenSettingsPasswordDialog_sendCode")}
        </Button>
      </DialogFooter>
    </form>
  );
}

function NewPasswordStep({ hasPassword, onDone }: { hasPassword: boolean; onDone: () => void }) {
  const t = useTranslations();
  const profile = useCitizenProfile();
  const [, update] = useCitizenAccountSettings();
  const [next, setNext] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [tried, setTried] = React.useState(false);
  /* The backend's common-password list, too large to ship with the page; until it
     arrives only that one rule is skipped, as in registration. */
  const [commonPasswords, setCommonPasswords] = React.useState<ReadonlySet<string>>();

  React.useEffect(() => {
    let live = true;
    loadCommonPasswords()
      .then((list) => {
        if (live) setCommonPasswords(list);
      })
      .catch(() => {
        /* The backend still checks. */
      });
    return () => {
      live = false;
    };
  }, []);

  const problems = newPasswordProblems({ next, confirm }, profile, commonPasswords);
  const fails = (...ids: PasswordRule[]) => ids.some((id) => problems.failing.includes(id));
  /* Met once something is typed and the rule passes; the common-password rule only once
     its list has loaded, so it never ticks before it has been checked. */
  const typed = next.length > 0;
  const rules: { id: string; label: string; met: boolean }[] = [
    {
      id: "length",
      label: t("citizenSettingsPasswordDialog_rule8To128Characters"),
      met: typed && !fails("length", "tooLong"),
    },
    {
      id: "numeric",
      label: t("citizenSettingsPasswordDialog_ruleNotOnlyNumbers"),
      met: typed && !fails("numeric"),
    },
    {
      id: "mobile",
      label: t("citizenSettingsPasswordDialog_ruleNotLikeYourMobileNumber"),
      met: typed && !fails("mobile"),
    },
    {
      id: "name",
      label: t("citizenSettingsPasswordDialog_ruleNotLikeYourName"),
      met: typed && !fails("name"),
    },
    ...(profile.email
      ? [
          {
            id: "email",
            label: t("citizenSettingsPasswordDialog_ruleNotLikeYourEmail"),
            met: typed && !fails("email"),
          },
        ]
      : []),
    {
      id: "common",
      label: t("citizenSettingsPasswordDialog_ruleNotACommonPassword"),
      met: typed && Boolean(commonPasswords) && !fails("common"),
    },
  ];
  const broken = problems.failing.length > 0;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (broken || problems.mismatch) return;
    update((settings) => ({ ...settings, passwordSetOn: todayIso() }));
    notify.success(
      hasPassword
        ? t("citizenSettingsPasswordDialog_passwordChanged")
        : t("citizenSettingsPasswordDialog_passwordSet"),
    );
    onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field data-invalid={tried && broken}>
        <FieldLabel>{t("citizenSettingsPasswordDialog_newPassword")}</FieldLabel>
        <SettingsPasswordInput
          autoComplete="new-password"
          autoFocus
          value={next}
          onChange={(event) => setNext(event.target.value)}
        />
        {/* Every rule stays in view while typing (owner, 2026-11-26): each ticks off as it
            is met, and any still unmet turns red when Save is pressed. */}
        <ul className="flex flex-col gap-1.5" aria-label={t("citizenSettingsPasswordDialog_rules")}>
          {rules.map(({ id, label, met }) => {
            const missed = tried && met === false;
            return (
              <li
                key={id}
                className={cn(
                  "flex items-center gap-2 text-caption",
                  met
                    ? "text-success-ink"
                    : missed
                      ? "text-destructive-ink"
                      : "text-muted-foreground",
                )}
              >
                {met ? (
                  <CheckIcon aria-hidden className="size-3.5 shrink-0" />
                ) : missed ? (
                  <CircleAlertIcon aria-hidden className="size-3.5 shrink-0" />
                ) : (
                  <CircleIcon aria-hidden className="size-3.5 shrink-0" />
                )}
                {label}
                <span className="sr-only">
                  {met
                    ? t("citizenSettingsPasswordDialog_met")
                    : t("citizenSettingsPasswordDialog_notMetYet")}
                </span>
              </li>
            );
          })}
        </ul>
      </Field>
      <Field data-invalid={tried && problems.mismatch}>
        <FieldLabel>{t("citizenSettingsPasswordDialog_confirmNewPassword")}</FieldLabel>
        <SettingsPasswordInput
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
        {tried && problems.mismatch ? (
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
