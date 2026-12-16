"use client";

import Link from "next/link";
import { ArrowUpRightIcon, RefreshCwIcon, UnplugIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { notify, StatusLine } from "@/components/feedback";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsControlRow } from "@/components/settings/settings-control-row";
import { Badge } from "@/components/ui/badge";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { MessageKey } from "@/i18n/messages";
import {
  byAttention,
  formatCheckedTime,
  inTrouble,
  lastChecked,
  overallState,
  summarise,
  troubleHeadline,
  workaroundFor,
  type IntegrationId,
  type IntegrationSignIn,
  type IntegrationState,
  type IntegrationStatus,
  type IntegrationWorkaround,
  type TroubleState,
} from "@/lib/integrations/status";
import { useIntegrationStatus } from "@/lib/integrations/use-integration-status";
import { cn } from "@/lib/utils";

const SERVICE: Record<IntegrationId, { name: MessageKey; use: MessageKey }> = {
  email: { name: "settingsIntegrations_email", use: "settingsIntegrations_emailUse" },
  "e-payment": { name: "settingsIntegrations_ePayment", use: "settingsIntegrations_ePaymentUse" },
  "e-sign": { name: "settingsIntegrations_eSign", use: "settingsIntegrations_eSignUse" },
  icops: { name: "settingsIntegrations_icops", use: "settingsIntegrations_icopsUse" },
  sms: { name: "settingsIntegrations_sms", use: "settingsIntegrations_smsUse" },
};

const STATE: Record<
  IntegrationState,
  { label: MessageKey; badge: "success" | "warning" | "destructive"; dot: string }
> = {
  operational: { label: "settingsIntegrations_operational", badge: "success", dot: "bg-success" },
  degraded: { label: "settingsIntegrations_degraded", badge: "warning", dot: "bg-warning" },
  down: { label: "settingsIntegrations_down", badge: "destructive", dot: "bg-destructive" },
};

/* The banner's line for one service in trouble: its name and state. */
const TROUBLE_TITLE: Record<TroubleState, MessageKey> = {
  down: "settingsIntegrations_serviceDown",
  degraded: "settingsIntegrations_serviceDegraded",
};

const EFFECT: Record<IntegrationId, Record<TroubleState, MessageKey>> = {
  email: { down: "settingsIntegrations_emailDown", degraded: "settingsIntegrations_emailDegraded" },
  "e-payment": {
    down: "settingsIntegrations_ePaymentDown",
    degraded: "settingsIntegrations_ePaymentDegraded",
  },
  "e-sign": {
    down: "settingsIntegrations_eSignDown",
    degraded: "settingsIntegrations_eSignDegraded",
  },
  icops: { down: "settingsIntegrations_icopsDown", degraded: "settingsIntegrations_icopsDegraded" },
  sms: { down: "settingsIntegrations_smsDown", degraded: "settingsIntegrations_smsDegraded" },
};

/* Court staff sign in with a password, so for them email and SMS carry only notifications
   and alerts: no line mentions a login OTP (stakeholder review C9, 9 Dec 2026). */
const PASSWORD_SIGN_IN_USE: Partial<Record<IntegrationId, MessageKey>> = {
  email: "settingsIntegrations_emailUseNoOtp",
  sms: "settingsIntegrations_smsUseNoOtp",
};

const PASSWORD_SIGN_IN_EFFECT: Partial<Record<IntegrationId, Record<TroubleState, MessageKey>>> = {
  email: {
    down: "settingsIntegrations_emailDownNoOtp",
    degraded: "settingsIntegrations_emailDegradedNoOtp",
  },
  sms: {
    down: "settingsIntegrations_smsDownNoOtp",
    degraded: "settingsIntegrations_smsDegradedNoOtp",
  },
};

/* A service's row says what stops in the state's own ink, so the effect reads with its
   badge. */
const TROUBLE_INK: Record<TroubleState, string> = {
  down: "text-destructive-muted-foreground",
  degraded: "text-warning-muted-foreground",
};

const WORKAROUND: Record<IntegrationWorkaround, MessageKey> = {
  "otp-by-sms": "settingsIntegrations_useOtpBySms",
  "otp-by-email": "settingsIntegrations_useOtpByEmail",
  "sign-on-paper": "settingsIntegrations_signOnPaper",
};

type SettingsIntegrationsProps = {
  /** How this person signs in, so a banner never offers a route they do not have. */
  signIn?: IntegrationSignIn;
};

/**
 * Whether each outside service the app depends on is working right now (owner,
 * 2026-11-25: a Settings section, after the Kerala Services Status dashboard). One line
 * for the whole list, then a row per service with what it does, problems first. Not
 * connected is a known state, not a failure: neutral, with no Try again.
 */
export function SettingsIntegrations({ signIn = "otp" }: SettingsIntegrationsProps) {
  const t = useTranslations();
  const { load, list, reload, refresh, refreshing } = useIntegrationStatus();
  if (load === "loading") return <Skeleton aria-hidden className="h-64 rounded-xl" />;
  if (load === "not-connected") {
    return (
      <StatusLine tone="neutral" icon={UnplugIcon}>
        {t("settingsIntegrations_statusIsntConnectedYet")}
      </StatusLine>
    );
  }
  if (load === "load-failed") {
    return (
      <StatusLine
        tone="error"
        action={
          <Button variant="outline" onClick={reload}>
            {t("settingsIntegrations_tryAgain")}
          </Button>
        }
      >
        {t("settingsIntegrations_statusDidntLoad")}
      </StatusLine>
    );
  }
  const summary = summarise(list);
  const overall = overallState(summary);
  const checked = lastChecked(list);
  const troubled = inTrouble(list);
  const headline = troubleHeadline(troubled);
  const named = (state: TroubleState) =>
    troubled
      .filter((item) => item.state === state)
      .map((item) => t(SERVICE[item.id].name))
      .join(", ");

  // What stops while a service is in trouble and, where the app has one, the other way to
  // do it (owner, 2026-12-07, option B). Court staff sign in with a password, so their
  // lines never mention a login OTP (stakeholder review C9).
  function effectOf(item: IntegrationStatus & { state: TroubleState }): string {
    const workaround = workaroundFor(item.id, list, signIn);
    const effect = t(
      (signIn === "password" && PASSWORD_SIGN_IN_EFFECT[item.id]?.[item.state]) ||
        EFFECT[item.id][item.state],
    );
    return workaround ? `${effect} ${t(WORKAROUND[workaround])}` : effect;
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Only when something is wrong, above the list, and one line however many services
          are in trouble (owner, 2026-12-09, option A): the service, or how many, with the
          names under it. What stops is said in each service's own row, beside its badge,
          so five outages make five rows, not a banner taller than the list. Contact
          support opens the Support page's contact details, so the number lives in one
          place; the arrow says it leaves Settings, as Support does in the menu. */}
      {headline ? (
        <Banner
          variant={overall === "down" ? "error" : "warning"}
          className="rounded-lg"
          action={
            <Button asChild variant="outline">
              <Link href="/support">
                {t("settingsIntegrations_contactSupport")}
                <ArrowUpRightIcon aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          }
        >
          {headline.kind === "one" ? (
            <p className="font-medium">
              {t(TROUBLE_TITLE[headline.item.state], {
                service: t(SERVICE[headline.item.id].name),
              })}
            </p>
          ) : (
            <>
              <p className="font-medium">
                {t(
                  headline.kind === "all-down"
                    ? "settingsIntegrations_servicesDown"
                    : "settingsIntegrations_servicesInTrouble",
                  { count: headline.count },
                )}
              </p>
              <p>
                {[
                  named("down") && t("settingsIntegrations_downList", { services: named("down") }),
                  named("degraded") &&
                    t("settingsIntegrations_degradedList", { services: named("degraded") }),
                ]
                  .filter(Boolean)
                  .join(" ")}
              </p>
            </>
          )}
        </Banner>
      ) : null}
      <SettingsCard
        sectionTitle
        note={
          checked ? (
            <>
              {t("settingsIntegrations_lastCheckedAt", { time: formatCheckedTime(checked) })}
              {/* Check again beside the time it was checked (stakeholder review A10). The
                  hit area grows to 40px; the icon stays the note's size. */}
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="relative after:absolute after:-inset-2"
                aria-label={t("settingsIntegrations_checkAgain")}
                disabled={refreshing}
                onClick={async () => {
                  if (!(await refresh()))
                    notify.error(t("settingsIntegrations_couldNotCheckAgain"));
                }}
              >
                <RefreshCwIcon aria-hidden className={cn(refreshing && "animate-spin")} />
              </Button>
            </>
          ) : undefined
        }
      >
        {/* With a banner saying what is wrong, the summary line would repeat it. */}
        {headline ? null : (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pb-4">
            <span className="flex items-center gap-2 text-body-compact font-semibold">
              <span
                aria-hidden
                className={cn("size-2 shrink-0 rounded-full", STATE[overall].dot)}
              />
              {t("settingsIntegrations_allRunning")}
            </span>
            <span className="text-caption text-muted-foreground">
              {t("settingsIntegrations_runningOfTotal", {
                running: summary.operational,
                total: summary.total,
              })}
            </span>
          </div>
        )}
        {byAttention(list).map((item) => (
          <SettingsControlRow
            key={item.id}
            title={t(SERVICE[item.id].name)}
            description={
              item.state === "operational" ? (
                t((signIn === "password" && PASSWORD_SIGN_IN_USE[item.id]) || SERVICE[item.id].use)
              ) : (
                <span className={TROUBLE_INK[item.state]}>
                  {effectOf({ ...item, state: item.state })}
                </span>
              )
            }
          >
            <Badge variant={STATE[item.state].badge}>{t(STATE[item.state].label)}</Badge>
          </SettingsControlRow>
        ))}
      </SettingsCard>
    </div>
  );
}
