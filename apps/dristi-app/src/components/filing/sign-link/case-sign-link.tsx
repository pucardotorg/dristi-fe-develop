"use client";

/**
 * A co-signer's signing link, against the backend (`/sign?draft=<case id>`).
 *
 * Someone named on a complaint signs it from their own account: the one that signs in
 * with the mobile number the filer gave for them (efiling §18; the backend matches them by
 * that number, `signer_q`). They can't read the filer's draft or the case, only the case's
 * signing package, so the page is built from it: who signs, which of them they are
 * (`isMe`), and whether they have signed. From there they sign with Aadhaar (the page goes
 * to C-DAC and comes back to `/esign/return`) or with their DSC (signed here).
 *
 * The backend does not yet let a co-signer record their own signature on the case (only
 * the filing side records one), so a signature made here may not be added to the
 * complaint. The page says so plainly, never that it was added.
 */

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { isNotIntegratedError } from "@/lib/data/source";
import { AADHAAR_SIGNING_METHOD, DSC_SIGNING_METHOD, type SigningMethod } from "@/lib/esign/types";
import { beginCaseEsign, listSigningMethods, signCaseWithDsc } from "@/lib/filing/case-esign";
import type { PackageSignatory, SigningPackage } from "@/lib/filing/types";
import { useSignedInAccount } from "@/lib/filing/use-signed-in-account";
import { useSigningPackage } from "@/lib/filing/use-signing-package";
import { SignInBlock } from "@/components/sign-in-block";
import { postProviderForm } from "@/components/esign/post-provider-form";
import {
  esignProblemMessage,
  esignProblemOf,
  type EsignInstrument,
  type EsignProblem,
} from "@/components/esign/esign-messages";
import { useLocale } from "@/components/shell/locale";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { StatusLine } from "@/components/ui/status-line";

export function CaseSignLink({ caseId }: { caseId: string }) {
  const t = useTranslations();
  const router = useRouter();
  const { locale, setLocale } = useLocale();
  const { state: who, refresh } = useSignedInAccount();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8 md:py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-title-l font-semibold">{t("caseSignLink_title")}</h1>
        <p className="text-body text-muted-foreground">{t("caseSignLink_intro")}</p>
      </header>

      {who.status === "checking" ? (
        <Checking label={t("caseSignLink_checking")} />
      ) : who.status === "signed-out" ? (
        <SignInBlock
          locale={locale}
          onLocaleChange={setLocale}
          onSeekHelp={() => router.push("/support")}
          onSignedIn={() => refresh()}
          onRegistered={() => refresh()}
        />
      ) : (
        <Signing caseId={caseId} />
      )}
    </main>
  );
}

function Checking({ label }: { label: string }) {
  return (
    <p role="status" className="flex items-center gap-3 text-body text-muted-foreground">
      <Spinner className="size-5" />
      {label}
    </p>
  );
}

/** Where the signatures stand, read from the case's signing package. */
function Signing({ caseId }: { caseId: string }) {
  const t = useTranslations();
  const { state, reload } = useSigningPackage(caseId);

  if (state.status === "idle" || state.status === "loading") {
    return <Checking label={t("caseSignLink_checking")} />;
  }
  if (state.status === "failed") {
    // Not connected is a known state, not a failure: no retry (AGENTS.md, Data).
    if (isNotIntegratedError(state.error)) {
      return <StatusLine tone="neutral">{t("caseSignLink_notConnected")}</StatusLine>;
    }
    return (
      <StatusLine
        tone="error"
        action={
          <Button type="button" variant="outline" size="sm" onClick={reload}>
            {t("caseSignLink_tryAgain")}
          </Button>
        }
      >
        {t("caseSignLink_couldntRead")}
      </StatusLine>
    );
  }
  // The backend answers the same for a case not out for signature and for an account that
  // does not sign it, so the line says both.
  if (!state.pkg) {
    return <StatusLine tone="warning">{t("caseSignLink_nothingToSign")}</StatusLine>;
  }
  return <SignHere caseId={caseId} pkg={state.pkg} onChanged={reload} />;
}

type EsignState =
  | { status: "idle" }
  | { status: "opening" }
  | { status: "dsc-signing" }
  /** The signature was made but could not be added to the complaint. */
  | { status: "not-recorded" }
  | { status: "blocked"; problem: EsignProblem; instrument: EsignInstrument; detail?: string };

type MethodsState =
  | { status: "loading" }
  | { status: "ready"; offered: SigningMethod[] }
  | { status: "failed"; problem: EsignProblem };

function SignHere({
  caseId,
  pkg,
  onChanged,
}: {
  caseId: string;
  pkg: SigningPackage;
  onChanged: () => void;
}) {
  const t = useTranslations();
  const mine = pkg.signatories.filter((s) => s.isMe === true);
  const owed = mine.filter((s) => !s.hasSigned);
  const [esign, setEsign] = React.useState<EsignState>({ status: "idle" });
  const [methods, setMethods] = React.useState<MethodsState>({ status: "loading" });

  React.useEffect(() => {
    if (owed.length === 0) return;
    const controller = new AbortController();
    listSigningMethods(controller.signal).then(
      (offered) => {
        if (controller.signal.aborted) return;
        setMethods(
          offered.length
            ? { status: "ready", offered }
            : { status: "failed", problem: "no-methods" },
        );
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setMethods({ status: "failed", problem: esignProblemOf(error).problem });
        }
      },
    );
    return () => controller.abort();
  }, [owed.length]);

  const offers = (method: string) =>
    methods.status === "ready" && methods.offered.some((m) => m.method === method);
  const busy = esign.status === "opening" || esign.status === "dsc-signing";

  const startAadhaar = async () => {
    if (busy) return;
    setEsign({ status: "opening" });
    try {
      // No draft: the package says which signatory this account is (`isMe`).
      const started = await beginCaseEsign(caseId, null, null, AADHAAR_SIGNING_METHOD);
      if (started.kind !== "redirect") {
        const problem = started.kind === "client-signature" ? "bad-provider" : started.kind;
        setEsign({ status: "blocked", problem, instrument: "aadhaar" });
        return;
      }
      // Kept "opening" while the browser leaves for C-DAC.
      postProviderForm(started.form);
    } catch (error) {
      setEsign({ status: "blocked", instrument: "aadhaar", ...esignProblemOf(error) });
    }
  };

  const startDsc = async () => {
    if (busy) return;
    setEsign({ status: "dsc-signing" });
    let signed = false;
    try {
      const started = await beginCaseEsign(caseId, null, null, DSC_SIGNING_METHOD);
      if (started.kind !== "client-signature") {
        const problem = started.kind === "redirect" ? "bad-provider" : started.kind;
        setEsign({ status: "blocked", problem, instrument: "dsc" });
        return;
      }
      const ok = await signCaseWithDsc(started.attempt, {
        onSigned: () => {
          signed = true;
        },
      });
      if (!ok) {
        setEsign({ status: "blocked", problem: "other", instrument: "dsc" });
        return;
      }
      setEsign({ status: "idle" });
      onChanged();
    } catch (error) {
      setEsign(
        signed
          ? { status: "not-recorded" }
          : { status: "blocked", instrument: "dsc", ...esignProblemOf(error) },
      );
    }
  };

  if (mine.length === 0) {
    return <StatusLine tone="warning">{t("caseSignLink_notASigner")}</StatusLine>;
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3" aria-labelledby="case-sign-link-who">
        <h2 id="case-sign-link-who" className="text-title-s font-semibold">
          {t("caseSignLink_whoSigns")}
        </h2>
        <ul className="flex flex-col divide-y divide-hairline rounded-xl border bg-card">
          {pkg.signatories.map((s) => (
            <SignatoryRow key={s.caseParticipantId} signatory={s} />
          ))}
        </ul>
      </section>

      {owed.length === 0 ? (
        <StatusLine tone="success">{t("caseSignLink_youHaveSigned")}</StatusLine>
      ) : esign.status === "not-recorded" ? (
        <StatusLine tone="warning" role="alert">
          {t("caseSignLink_signedNotRecorded")}
        </StatusLine>
      ) : (
        <section className="flex flex-col gap-3">
          {methods.status === "loading" ? (
            <Checking label={t("caseSignLink_checking")} />
          ) : methods.status === "failed" ? (
            <StatusLine tone={methods.problem === "not-connected" ? "neutral" : "error"}>
              {esignProblemMessage(t, methods.problem)}
            </StatusLine>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row">
              {offers(AADHAAR_SIGNING_METHOD) ? (
                <Button type="button" onClick={startAadhaar} disabled={busy}>
                  {esign.status === "opening" ? <Spinner data-icon="inline-start" /> : null}
                  {t("caseSignLink_signWithAadhaar")}
                </Button>
              ) : null}
              {offers(DSC_SIGNING_METHOD) ? (
                <Button type="button" variant="outline" onClick={startDsc} disabled={busy}>
                  {esign.status === "dsc-signing" ? <Spinner data-icon="inline-start" /> : null}
                  {t("caseSignLink_signWithDsc")}
                </Button>
              ) : null}
            </div>
          )}
          {esign.status === "blocked" ? (
            <StatusLine tone="error" role="alert">
              {esignProblemMessage(t, esign.problem, {
                instrument: esign.instrument,
                detail: esign.detail,
              })}
            </StatusLine>
          ) : null}
        </section>
      )}
    </div>
  );
}

function SignatoryRow({ signatory }: { signatory: PackageSignatory }) {
  const t = useTranslations();
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="flex min-w-0 flex-col">
        <span className="flex items-center gap-2 text-body font-medium">
          <span className="truncate">{signatory.name}</span>
          {signatory.isMe ? <Badge variant="info">{t("caseSignLink_you")}</Badge> : null}
        </span>
        <span className="text-caption text-muted-foreground">{signatory.label}</span>
      </div>
      <Badge variant={signatory.hasSigned ? "success" : "warning"}>
        {signatory.hasSigned ? t("caseSignLink_signed") : t("caseSignLink_waiting")}
      </Badge>
    </li>
  );
}
