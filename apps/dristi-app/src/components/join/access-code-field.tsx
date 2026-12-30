"use client";

import * as React from "react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { ArrowRightIcon, EyeIcon, EyeOffIcon, FlaskConicalIcon } from "lucide-react";

import { StatusFieldControl, StatusFieldError, StatusLine } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { IS_SANDBOX } from "@/lib/data/source";
import { joinDialog } from "@/lib/join/content";
import { CODE_ANSWERS, type CodeAnswer, type CodeCheck } from "@/lib/join/use-code-check";
import { pick, type Locale } from "@/lib/onboarding/content";
import { cn } from "@/lib/utils";

export const CODE_LENGTH = 6;

/**
 * The six-digit access code, asked the same way in the advocate's and the litigant's join
 * windows. Hidden as it is typed, one dot per digit, with the eye at the end of the field,
 * where a password has it (design critique, Dec 24; owner, Dec 29).
 * It also says how the check went: too short or wrong on the field itself, a long wait or
 * no connection on a line under it.
 */
export function AccessCodeField({
  id,
  value,
  onChange,
  attempt,
  check,
  locale,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Refused presses, from `useRefusal`: too short, or a code that does not match. */
  attempt: number;
  check: CodeCheck;
  locale: Locale;
}) {
  const [shown, setShown] = React.useState(false);
  const busy = check === "checking" || check === "slow";
  const short = attempt > 0 && value.length !== CODE_LENGTH;
  const error =
    check === "wrong"
      ? pick(joinDialog.codeWrong, locale)
      : short
        ? pick(joinDialog.codeError, locale)
        : null;

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{pick(joinDialog.codeLabel, locale)}</FieldLabel>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <StatusFieldControl attempt={attempt}>
            <InputOTP
              id={id}
              maxLength={CODE_LENGTH}
              pattern={REGEXP_ONLY_DIGITS}
              inputMode="numeric"
              autoComplete="off"
              value={value}
              readOnly={busy}
              aria-busy={busy}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={onChange}
            >
              <InputOTPGroup className="w-full">
                {Array.from({ length: CODE_LENGTH }, (_, index) => (
                  <InputOTPSlot
                    key={index}
                    index={index}
                    aria-invalid={Boolean(error) || undefined}
                    className={cn(
                      "h-12 w-auto flex-1",
                      // The dot is drawn small for its size, so it takes a larger one.
                      shown
                        ? "text-body font-semibold"
                        : "text-title-l font-semibold [-webkit-text-security:disc]",
                      busy && "text-muted-foreground",
                    )}
                  />
                ))}
              </InputOTPGroup>
            </InputOTP>
          </StatusFieldControl>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          aria-label={pick(joinDialog.codeShow, locale)}
          aria-pressed={shown}
          onClick={() => setShown((current) => !current)}
          className="-mr-2 shrink-0 text-foreground"
        >
          {shown ? (
            <EyeOffIcon aria-hidden className="size-5" />
          ) : (
            <EyeIcon aria-hidden className="size-5" />
          )}
        </Button>
      </div>
      {error ? (
        <div id={`${id}-error`}>
          <StatusFieldError attempt={attempt}>{error}</StatusFieldError>
        </div>
      ) : null}
      {check === "slow" ? (
        <StatusLine tone="info">{pick(joinDialog.codeSlow, locale)}</StatusLine>
      ) : null}
      {check === "offline" ? (
        <StatusLine tone="error">{pick(joinDialog.codeOffline, locale)}</StatusLine>
      ) : null}
    </Field>
  );
}

const ANSWER_LABEL = {
  match: joinDialog.codeSandboxMatch,
  wrong: joinDialog.codeSandboxWrong,
  slow: joinDialog.codeSandboxSlow,
  offline: joinDialog.codeSandboxOffline,
} as const;

/**
 * Sandbox only, under the flask as on Pay: what the next check answers. Not modal: a modal
 * menu inside the dialog leaves the page pointer-locked once an item is chosen.
 */
export function CodeAnswerMenu({
  value,
  onChange,
  locale,
}: {
  value: CodeAnswer;
  onChange: (value: CodeAnswer) => void;
  locale: Locale;
}) {
  if (!IS_SANDBOX) return null;
  return (
    <DropdownMenu modal={false}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={pick(joinDialog.codeSandboxTip, locale)}
              className="text-muted-foreground"
            >
              <FlaskConicalIcon aria-hidden />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{pick(joinDialog.codeSandboxTip, locale)}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>{pick(joinDialog.codeSandboxLabel, locale)}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(next) => onChange(next as CodeAnswer)}
        >
          {CODE_ANSWERS.map((answer) => (
            <DropdownMenuRadioItem key={answer} value={answer}>
              {pick(ANSWER_LABEL[answer], locale)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Verify, which waits in place while the code is checked: nothing else on the step moves. */
export function CodeSubmitButton({
  form,
  busy,
  locale,
}: {
  form: string;
  busy: boolean;
  locale: Locale;
}) {
  return (
    <Button
      type="submit"
      form={form}
      aria-busy={busy}
      data-icon="inline-end"
      className="flex-1 sm:flex-none"
    >
      {busy ? <Spinner aria-hidden /> : null}
      {pick(busy ? joinDialog.codeChecking : joinDialog.codeVerify, locale)}
      {busy ? null : <ArrowRightIcon aria-hidden />}
    </Button>
  );
}
