"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { DscLookup, InstrumentChoice, OtpEntry } from "@/components/filing/sign-stages";
import { CURRENT_STAFF } from "@/lib/employee/content";

/**
 * Signing, after the confirm: the e-sign itself (signing-methods §3, §5).
 *
 * Kerala switches on DSC and Regular Aadhaar e-sign. Several processes at once can only
 * be signed with a DSC (`SGM-15`), so a selection goes straight to it with nothing to
 * choose. One process can take either, and the signer chooses (§5). The stages are the
 * filing flow's own (`filing/sign-stages`), as pending tasks' bulk signing uses.
 */
export type SignStep = "method" | "dsc" | "otp";

export function firstSignStep(count: number): SignStep {
  return count > 1 ? "dsc" : "method";
}

/** How long the sandbox takes to "find" the certificate on this computer. */
const DSC_LOOKUP_MS = 1100;

export type SignSteps = {
  step: SignStep;
  setStep: (step: SignStep) => void;
  otp: string;
  setOtp: (otp: string) => void;
  resent: boolean;
  resend: () => void;
  found: boolean;
  /** Whether the stage's sign button can go. */
  ready: boolean;
};

export function useSignSteps(count: number): SignSteps {
  const [step, setStepState] = React.useState<SignStep>(firstSignStep(count));
  const [otp, setOtp] = React.useState("");
  const [resent, setResent] = React.useState(false);
  const [found, setFound] = React.useState(false);

  React.useEffect(() => {
    if (step !== "dsc" || found) return;
    const timer = window.setTimeout(() => setFound(true), DSC_LOOKUP_MS);
    return () => window.clearTimeout(timer);
  }, [step, found]);

  function setStep(next: SignStep) {
    if (next === "dsc") setFound(false);
    if (next === "otp") {
      setOtp("");
      setResent(false);
    }
    setStepState(next);
  }

  return {
    step,
    setStep,
    otp,
    setOtp,
    resent,
    resend: () => setResent(true),
    found,
    ready: step === "dsc" ? found : step === "otp" ? otp.length === 6 : false,
  };
}

/** The stage's title and line; `method` keeps the confirm's own question as its title. */
export function useSignStepCopy(): (
  step: SignStep,
  question: string,
) => { title: string; line: string | null } {
  const t = useTranslations();
  return (step, question) =>
    step === "dsc"
      ? { title: t("processSign_dscTitle"), line: t("processSign_dscLine") }
      : step === "otp"
        ? { title: t("processSign_otpTitle"), line: t("processSign_otpLine") }
        : { title: question, line: null };
}

/** The label of the stage's sign button, or null where the stage has none (the choice). */
export function useSignGo(): (step: SignStep) => string | null {
  const t = useTranslations();
  return (step) =>
    step === "dsc" ? t("processSign_dscGo") : step === "otp" ? t("processSign_otpGo") : null;
}

export function SignStepBody({ steps, id }: { steps: SignSteps; id: string }) {
  switch (steps.step) {
    case "method":
      return (
        <InstrumentChoice
          onAadhaar={() => steps.setStep("otp")}
          onDsc={() => steps.setStep("dsc")}
        />
      );
    case "dsc":
      return <DscLookup found={steps.found} holder={CURRENT_STAFF.name} />;
    case "otp":
      return (
        <OtpEntry
          id={id}
          value={steps.otp}
          onChange={steps.setOtp}
          resent={steps.resent}
          onResend={steps.resend}
        />
      );
  }
}
