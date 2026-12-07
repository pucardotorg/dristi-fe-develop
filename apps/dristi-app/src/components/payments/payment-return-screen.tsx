"use client";

/**
 * Where the browser lands after paying at the gateway: the backend redirects here with
 * `?payment_id=…&status=…`. The `status` is never trusted (the backend's advice, and
 * e-GRAS's): the screen asks the backend to check with the gateway, waits for the
 * outcome, makes sure a paid case is filed, and takes the person back to the complaint's
 * Sign step, which shows the result. When this browser has no draft for the case, the
 * result is said here with the way back to the filings.
 *
 * The same layout as the e-sign return page (`/esign/return`).
 */

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { isNotIntegratedError } from "@/lib/data/source";
import { finishCasePayment, type PaymentFinish } from "@/lib/filing/case-payment";
import { FILINGS_HOME, stepHref } from "@/lib/filing/steps";
import { PAYMENT_RESULT_PARAM, parsePaymentReturn } from "@/lib/payments/payment-flow";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { StatusLine } from "@/components/ui/status-line";

type ScreenState =
  | { status: "checking" }
  | { status: "done"; result: PaymentFinish }
  | { status: "error"; notConnected: boolean };

export function PaymentReturnScreen() {
  const t = useTranslations();
  const router = useRouter();
  const searchParams = useSearchParams();
  const back = React.useMemo(
    () => parsePaymentReturn(new URLSearchParams(searchParams)),
    [searchParams],
  );
  const [state, setState] = React.useState<ScreenState>({ status: "checking" });

  React.useEffect(() => {
    if (!back) return;
    const controller = new AbortController();
    finishCasePayment(back.paymentId, controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return;
        if (result.draftId) {
          const query = new URLSearchParams({ [PAYMENT_RESULT_PARAM]: result.payment.id });
          router.replace(`${stepHref(result.draftId, "sign")}?${query}`);
          return;
        }
        setState({ status: "done", result });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", notConnected: isNotIntegratedError(error) });
      },
    );
    return () => controller.abort();
  }, [back, router]);

  let body: React.ReactNode;
  if (!back) {
    body = <StatusLine tone="error">{t("paymentReturn_noPayment")}</StatusLine>;
  } else if (state.status === "checking") {
    body = (
      <p role="status" className="flex items-center gap-3 text-body text-muted-foreground">
        <Spinner className="size-5" />
        {t("paymentReturn_checking")}
      </p>
    );
  } else if (state.status === "error") {
    body = (
      <StatusLine tone={state.notConnected ? "neutral" : "error"}>
        {state.notConnected ? t("casePayment_notConnected") : t("paymentReturn_couldNotCheck")}
      </StatusLine>
    );
  } else {
    const { payment } = state.result;
    body =
      payment.status === "SUCCESS" ? (
        <StatusLine tone="success">{t("paymentReturn_paid")}</StatusLine>
      ) : payment.status === "FAILED" || payment.status === "CANCELLED" ? (
        <StatusLine tone="error">
          {payment.failureMessage
            ? t("casePayment_lastFailed", { reason: payment.failureMessage })
            : t("casePayment_lastFailedGeneric")}
        </StatusLine>
      ) : (
        <StatusLine tone="warning">{t("paymentReturn_pending")}</StatusLine>
      );
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 md:py-12">
      <h1 className="text-title-l font-semibold">{t("paymentReturn_title")}</h1>
      {body}
      {state.status !== "checking" || !back ? (
        <div>
          <Button asChild variant="outline">
            <Link href={FILINGS_HOME}>{t("esignComplete_backToFilings")}</Link>
          </Button>
        </div>
      ) : null}
    </main>
  );
}
