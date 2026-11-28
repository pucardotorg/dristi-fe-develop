"use client";

import { useTranslations } from "next-intl";

import { useCourtAccountSettings } from "@/components/employee/use-court-account-settings";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { Badge } from "@/components/ui/badge";
import { dscExpired } from "@/lib/employee/court-account-settings";
import { formatListingDate } from "@/lib/employee/hearings";
import { todayIsoDay } from "@/lib/employee/sign-process";
import { CourtSettingsSignatureAction } from "./court-settings-signature-action";

/**
 * A DSC for signing in bulk (SGN-05), for a seat that signs. The method is still chosen
 * at each signing; this only keeps which certificate is this login's. Set up, replace and
 * remove sit beside the heading.
 */
export function CourtSettingsSignature() {
  const t = useTranslations();
  const [settings] = useCourtAccountSettings();
  const dsc = settings.dsc;
  if (!dsc) {
    return (
      <SettingsCard sectionTitle action={<CourtSettingsSignatureAction />}>
        <SettingsRow
          label={t("courtSettingsSignature_status")}
          description={t("courtSettingsSignature_neededToSignInBulk")}
        >
          <span className="text-muted-foreground">{t("courtSettingsSignature_notSetUp")}</span>
        </SettingsRow>
      </SettingsCard>
    );
  }
  const expired = dscExpired(dsc, todayIsoDay());
  return (
    <SettingsCard sectionTitle action={<CourtSettingsSignatureAction />}>
      <SettingsRow label={t("courtSettingsSignature_status")}>
        <Badge variant={expired ? "destructive" : "success"}>
          {expired ? t("courtSettingsSignature_expired") : t("courtSettingsSignature_ready")}
        </Badge>
      </SettingsRow>
      <SettingsRow label={t("courtSettingsSignature_issuedTo")}>{dsc.holder}</SettingsRow>
      <SettingsRow label={t("courtSettingsSignature_issuedBy")}>{dsc.issuer}</SettingsRow>
      <SettingsRow label={t("courtSettingsSignature_validUntil")}>
        {formatListingDate(dsc.validTo)}
      </SettingsRow>
    </SettingsCard>
  );
}
