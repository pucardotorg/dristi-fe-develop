"use client";

import Link from "next/link";
import { UnplugIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { StatusLine } from "@/components/feedback";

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
  lastChecked,
  overallState,
  summarise,
  type IntegrationId,
  type IntegrationState,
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

/**
 * Whether each outside service the app depends on is working right now (owner,
 * 2026-11-25: a Settings section, after the Kerala Services Status dashboard). One line
 * for the whole list, then a row per service with what it does, problems first. Not
 * connected is a known state, not a failure: neutral, with no Try again.
 */
export function SettingsIntegrations() {
  const t = useTranslations();
  const { load, list, reload } = useIntegrationStatus();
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
  const headline =
    overall === "down"
      ? t("settingsIntegrations_countDown", { count: summary.down })
      : overall === "degraded"
        ? t("settingsIntegrations_countDegraded", { count: summary.degraded })
        : t("settingsIntegrations_allRunning");
  const trouble = overall !== "operational";
  return (
    <div className="flex flex-col gap-4">
      <SettingsCard
        sectionTitle
        note={
          checked
            ? t("settingsIntegrations_checkedAt", { time: formatCheckedTime(checked) })
            : undefined
        }
      >
        {/* With a banner saying what is wrong, the summary line would repeat it. */}
        {trouble ? null : (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pb-4">
            <span className="flex items-center gap-2 text-body-compact font-semibold">
              <span
                aria-hidden
                className={cn("size-2 shrink-0 rounded-full", STATE[overall].dot)}
              />
              {headline}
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
            description={t(SERVICE[item.id].use)}
          >
            <Badge variant={STATE[item.state].badge}>{t(STATE[item.state].label)}</Badge>
          </SettingsControlRow>
        ))}
      </SettingsCard>
      {/* Only when something is wrong, under the list, with who to contact (Abhiram and
          owner, 2026-12-01, D4, moved below): quiet the rest of the time. It opens the Support page's
          contact details, so the number lives in one place. */}
      {trouble ? (
        <Banner
          variant={overall === "down" ? "error" : "warning"}
          className="rounded-lg"
          action={
            <Button asChild variant="outline">
              <Link href="/support">{t("settingsIntegrations_contactSupport")}</Link>
            </Button>
          }
        >
          <span className="font-medium">{headline}</span>
        </Banner>
      ) : null}
    </div>
  );
}
