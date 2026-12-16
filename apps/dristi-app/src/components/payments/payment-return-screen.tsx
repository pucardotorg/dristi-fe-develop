"use client";

/**
 * Where the browser lands after paying at the gateway: the backend redirects here with
 * `?payment_id=…&status=…`. When it cannot tell which payment came back (it cannot read
 * e-GRAS's reply until it has the response key) it sends `?status=UNKNOWN` alone, and the
 * payment this browser noted before leaving is used instead.
 *
 * The `status` is never trusted (the backend's advice, and e-GRAS's): the screen asks the
 * backend to check with the gateway, waits for the outcome, makes sure a paid case is
 * filed, and takes the person back to the complaint's Sign step, which shows the result.
 * When this browser has no draft for the case, the result is said here with the way back
 * to the filings. With no payment to go on at all, the person is sent to their filing,
 * whose "Check again" asks the backend the same way.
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
import {
  PAYMENT_RESULT_PARAM,
  PENDING_PAYMENT_KEY,
  resolvePaymentReturn,
} from "@/lib/payments/payment-flow";
import { removeLocalStorageValue, useLocalStorageValue } from "@/hooks/use-local-storage-value";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { StatusLine } from "@/components/ui/status-line";

type ScreenState =
  | { status: "checking" }
  /** Answered, and on the way to Sign, which shows the result. */
  | { status: "leaving" }
  | { status: "done"; result: PaymentFinish }
  | { status: "error"; notConnected: boolean };

const subscribeNothing = () => () => {};

/** False on the server and while hydrating, so browser storage is read only after. */
function useHydrated(): boolean {
  return React.useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
}

export function PaymentReturnScreen() {
  const t = useTranslations();
  const router = useRouter();
  const searchParams = useSearchParams();
  const hydrated = useHydrated();
  const note = useLocalStorageValue(PENDING_PAYMENT_KEY);
  const paymentId = React.useMemo(
    () => resolvePaymentReturn(new URLSearchParams(searchParams), note, new Date())?.paymentId,
    [searchParams, note],
  );
  const [state, setState] = React.useState<ScreenState>({ status: "checking" });

  React.useEffect(() => {
    if (!paymentId) return;
    const controller = new AbortController();
    finishCasePayment(paymentId, controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return;
        // Answered first, so the note's removal below never reads as "nothing to check".
        setState(result.draftId ? { status: "leaving" } : { status: "done", result });
        // The person is back and the payment answered for: the note has done its job.
        removeLocalStorageValue(PENDING_PAYMENT_KEY);
        if (result.draftId) {
          const query = new URLSearchParams({ [PAYMENT_RESULT_PARAM]: result.payment.id });
          router.replace(`${stepHref(result.draftId, "sign")}?${query}`);
        }
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", notConnected: isNotIntegratedError(error) });
      },
    );
    return () => controller.abort();
  }, [paymentId, router]);

  // Clearing the note once answered leaves no id behind, so a result already in wins.
  const missing = hydrated && !paymentId && state.status === "checking";

  let body: React.ReactNode;
  if (missing) {
    body = <StatusLine tone="warning">{t("paymentReturn_noPayment")}</StatusLine>;
  } else if (state.status === "checking" || state.status === "leaving") {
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
      {state.status === "done" || state.status === "error" || missing ? (
        <div>
          <Button asChild variant="outline">
            <Link href={FILINGS_HOME}>{t("esignComplete_backToFilings")}</Link>
          </Button>
        </div>
      ) : null}
    </main>
  );
}
