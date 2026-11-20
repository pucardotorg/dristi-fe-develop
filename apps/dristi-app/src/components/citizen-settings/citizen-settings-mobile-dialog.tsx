"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { MobileInput } from "@/components/filing/inputs";
import { notify } from "@/components/feedback";
import { MaskedOtp } from "@/components/registration/masked-otp";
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
import { mobileDisplayValue } from "@/lib/cases/witnesses";
import { mobileProblem, otpComplete } from "@/lib/citizen-settings/account";

import { useCitizenAccountSettings } from "./use-citizen-account-settings";

type CitizenSettingsMobileDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  current: string;
};

/**
 * Change the mobile number the account signs in with: the new number, then the OTP sent
 * to it, so a mistyped number cannot lock the person out. The sandbox sends no SMS; any
 * six digits verify. Multi-step, so a click outside does not close it.
 */
export function CitizenSettingsMobileDialog({
  open,
  onOpenChange,
  current,
}: CitizenSettingsMobileDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Only the OTP step has a description, the number it went to; it is read with the
          step's own heading. */}
      <DialogContent
        className="sm:max-w-md"
        aria-describedby={undefined}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <MobileSteps current={current} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function MobileSteps({ current, onDone }: { current: string; onDone: () => void }) {
  const t = useTranslations();
  const [, update] = useCitizenAccountSettings();
  const [mobile, setMobile] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const [tried, setTried] = React.useState(false);

  const problem = mobileProblem(mobile, current);
  const mobileError =
    tried && problem
      ? problem === "same"
        ? t("citizenSettingsMobileDialog_thisIsAlreadyYourNumber")
        : t("citizenSettingsMobileDialog_enterA10DigitMobileNumber")
      : null;

  function sendOtp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (problem) return;
    setTried(false);
    setOtp("");
    setSentTo(mobile);
  }

  function verify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (!sentTo || !otpComplete(otp)) return;
    update((settings) => ({ ...settings, mobile: sentTo }));
    notify.success(t("citizenSettingsMobileDialog_mobileNumberChanged"));
    onDone();
  }

  if (!sentTo) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{t("citizenSettingsMobileDialog_changeMobileNumber")}</DialogTitle>
        </DialogHeader>
        <form noValidate onSubmit={sendOtp} className="flex flex-col gap-5">
          <Field data-invalid={Boolean(mobileError)}>
            <FieldLabel>{t("citizenSettingsMobileDialog_newMobileNumber")}</FieldLabel>
            <MobileInput
              value={mobile}
              onChange={setMobile}
              placeholder={t("citizenSettingsMobileDialog_10DigitNumber")}
            />
            {mobileError ? <FieldError>{mobileError}</FieldError> : null}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onDone}>
              {t("common_cancel")}
            </Button>
            <Button type="submit">{t("citizenSettingsMobileDialog_sendOtp")}</Button>
          </DialogFooter>
        </form>
      </>
    );
  }

  const otpError = tried && !otpComplete(otp);
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("citizenSettingsMobileDialog_enterTheOtp")}</DialogTitle>
        <DialogDescription>
          {t("citizenSettingsMobileDialog_sentToMobile", { mobile: mobileDisplayValue(sentTo) })}
        </DialogDescription>
      </DialogHeader>
      <form noValidate onSubmit={verify} className="flex flex-col gap-5">
        <Field data-invalid={otpError}>
          <FieldLabel>{t("citizenSettingsMobileDialog_otp")}</FieldLabel>
          <MaskedOtp value={otp} onChange={setOtp} revealed />
          {otpError ? (
            <FieldError>{t("citizenSettingsMobileDialog_enterThe6DigitOtp")}</FieldError>
          ) : null}
        </Field>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setTried(false);
              setSentTo(null);
            }}
          >
            {t("common_back")}
          </Button>
          <Button type="submit">{t("citizenSettingsMobileDialog_verify")}</Button>
        </DialogFooter>
      </form>
    </>
  );
}
