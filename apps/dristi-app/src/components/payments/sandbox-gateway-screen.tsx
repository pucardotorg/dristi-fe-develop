"use client";

/**
 * Sandbox only: the stand-in for e-GRAS and the bank. The sandbox's `createPayment` sends
 * the browser here instead of the gateway; the person picks the result, it is reported as
 * the gateway's callback would report it, and the browser goes to the same landing route
 * the backend redirects to. No money moves. In any other build the page does not exist.
 */

import * as React from "react";
import { notFound, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { IS_SANDBOX } from "@/lib/data/source";
import { getRepository } from "@/lib/payments/data";
import { PAYMENT_RETURN_PATH } from "@/lib/payments/payment-flow";
import type { SandboxPaymentOutcome } from "@/lib/payments/types";
import { Button } from "@/components/ui/button";
import { StatusLine } from "@/components/ui/status-line";

const HINT: Record<SandboxPaymentOutcome, string> = {
  success: "SUCCESS",
  failure: "FAILED",
  pending: "PENDING",
};

export function SandboxGatewayScreen() {
  if (!IS_SANDBOX) notFound();
  return <SandboxGateway />;
}

function SandboxGateway() {
  const t = useTranslations();
  const router = useRouter();
  const paymentId = useSearchParams().get("payment_id") ?? "";
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  const choose = async (outcome: SandboxPaymentOutcome) => {
    setBusy(true);
    setFailed(false);
    try {
      await getRepository().settleSandboxPayment(paymentId, outcome);
      const query = new URLSearchParams({ payment_id: paymentId, status: HINT[outcome] });
      router.replace(`${PAYMENT_RETURN_PATH}?${query}`);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-title-l font-semibold">{t("paymentSandbox_title")}</h1>
        <p className="text-body text-muted-foreground">{t("paymentSandbox_description")}</p>
      </div>
      {failed ? <StatusLine tone="error">{t("paymentSandbox_couldNotReport")}</StatusLine> : null}
      <div className="flex flex-col gap-3">
        <Button disabled={busy || !paymentId} onClick={() => void choose("success")}>
          {t("paymentSandbox_pay")}
        </Button>
        <Button
          variant="outline"
          disabled={busy || !paymentId}
          onClick={() => void choose("failure")}
        >
          {t("paymentSandbox_fail")}
        </Button>
        <Button
          variant="outline"
          disabled={busy || !paymentId}
          onClick={() => void choose("pending")}
        >
          {t("paymentSandbox_leavePending")}
        </Button>
      </div>
    </main>
  );
}
