import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsControlRow } from "@/components/settings/settings-control-row";
import { Badge } from "@/components/ui/badge";
import type { MessageKey } from "@/i18n/messages";
import { readIntegrationStatus } from "@/lib/integrations/repository";
import {
  byAttention,
  formatCheckedTime,
  lastChecked,
  overallState,
  summarise,
  type IntegrationId,
  type IntegrationState,
} from "@/lib/integrations/status";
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
 * for the whole list, then a row per service with what it does, problems first.
 */
export function SettingsIntegrations() {
  const t = useTranslations();
  const list = readIntegrationStatus();
  const summary = summarise(list);
  const overall = overallState(summary);
  const checked = lastChecked(list);
  const headline =
    overall === "down"
      ? t("settingsIntegrations_countDown", { count: summary.down })
      : overall === "degraded"
        ? t("settingsIntegrations_countDegraded", { count: summary.degraded })
        : t("settingsIntegrations_allRunning");
  return (
    <SettingsCard
      note={
        checked
          ? t("settingsIntegrations_checkedAt", { time: formatCheckedTime(checked) })
          : undefined
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pb-4">
        <span className="flex items-center gap-2 text-body-compact font-semibold">
          <span aria-hidden className={cn("size-2 shrink-0 rounded-full", STATE[overall].dot)} />
          {headline}
        </span>
        <span className="text-caption text-muted-foreground">
          {t("settingsIntegrations_runningOfTotal", {
            running: summary.operational,
            total: summary.total,
          })}
        </span>
      </div>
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
  );
}
