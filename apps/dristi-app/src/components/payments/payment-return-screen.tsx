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
 * Outside the app's shell, like the gateway's own page. Every state is the page's only
 * content, so it is a centred `PageOutcome` under the brand bar, as a dead link is
 * (`sign-link-screen`), with the same words and facts as the pay window's outcomes on Sign.
 * Nothing on this page may read as "the payment failed" unless the gateway said so.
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
import { ReceiptTextIcon } from "lucide-react";

import { BrandLockup } from "@/components/brand-lockup";
import { OutcomeSummary, PageOutcome, StatusMark, type MarkTone } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import {
  DescriptionDetails,
  DescriptionList,
  DescriptionRow,
  DescriptionTerm,
} from "@/components/ui/description-list";
import { Spinner } from "@/components/ui/spinner";
import { money } from "@/lib/filing/format";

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

  const back = (
    <Button asChild size="lg">
      <Link href={FILINGS_HOME}>{t("esignComplete_backToFilings")}</Link>
    </Button>
  );

  let outcome: {
    tone: MarkTone;
    title: string;
    body?: string;
    facts?: React.ReactNode;
  } | null = null;
  if (missing) {
    // Rare, and the payment is not lost: say where to look, never that it failed.
    outcome = {
      tone: "neutral",
      title: t("paymentReturn_checkItInYourFiling"),
      body: t("paymentReturn_thisPageCantTellWhichPayment"),
    };
  } else if (state.status === "error") {
    outcome = state.notConnected
      ? { tone: "neutral", title: t("casePayment_notConnected") }
      : {
          tone: "neutral",
          title: t("paymentReturn_couldntCheckThisPayment"),
          body: t("paymentReturn_yourFilingShowsWhereItStands"),
        };
  } else if (state.status === "done") {
    const { payment } = state.result;
    const reference = payment.providerReference ?? payment.paymentNumber;
    const amountRow = (paid: boolean) => (
      <DescriptionRow className="border-hairline">
        <DescriptionTerm>
          {t(paid ? "paymentReturn_amountPaid" : "paymentReturn_amount")}
        </DescriptionTerm>
        <DescriptionDetails className="inline-flex items-center gap-2 font-semibold tabular-nums">
          {money(payment.amount)}
          {paid ? <StatusMark size={14} tone="success" still /> : null}
        </DescriptionDetails>
      </DescriptionRow>
    );
    const referenceRow = (
      <DescriptionRow className="border-hairline">
        <DescriptionTerm>{t("paymentReturn_paymentReference")}</DescriptionTerm>
        <DescriptionDetails className="font-mono break-all">{reference}</DescriptionDetails>
      </DescriptionRow>
    );
    if (payment.status === "SUCCESS") {
      outcome = {
        tone: "success",
        title: t("paymentReturn_paymentSuccessful"),
        body: t("paymentReturn_openYourFilingToSeeTheCase"),
        facts: (
          <>
            {amountRow(true)}
            {referenceRow}
          </>
        ),
      };
    } else if (payment.status === "FAILED" || payment.status === "CANCELLED") {
      // Told as on Sign: a cancel is not reported apart, and money may come back later.
      outcome = {
        tone: "error",
        title: t("paymentReturn_paymentDidntGoThrough"),
        body: t("paymentReturn_ifAnyAmountWasDebited"),
        facts: payment.failureMessage ? (
          <DescriptionRow className="border-hairline">
            <DescriptionTerm>{t("paymentReturn_reason")}</DescriptionTerm>
            <DescriptionDetails>{payment.failureMessage}</DescriptionDetails>
          </DescriptionRow>
        ) : undefined,
      };
    } else {
      outcome = {
        tone: "info",
        title: t("paymentReturn_paymentPending"),
        body: t("paymentReturn_waitingForTheBank"),
        facts: (
          <>
            {amountRow(false)}
            {referenceRow}
          </>
        ),
      };
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex h-14 shrink-0 items-center border-b border-hairline px-4 md:px-6">
        <BrandLockup className="h-9" />
      </header>
      {/* Nothing else is on the page, so the state sits in its middle. */}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-2 px-4 py-12">
        {outcome ? (
          <>
            <PageOutcome
              tone={outcome.tone}
              icon={outcome.tone === "neutral" ? ReceiptTextIcon : undefined}
              title={outcome.title}
              body={outcome.body}
              action={outcome.facts ? undefined : back}
            />
            {outcome.facts ? (
              <>
                <OutcomeSummary>
                  <DescriptionList>{outcome.facts}</DescriptionList>
                </OutcomeSummary>
                <div className="flex justify-center pt-4">{back}</div>
              </>
            ) : null}
          </>
        ) : (
          <p
            role="status"
            className="flex flex-col items-center gap-4 text-center text-body text-muted-foreground"
          >
            <Spinner className="size-8" />
            {t("paymentReturn_checking")}
          </p>
        )}
      </main>
    </div>
  );
}
