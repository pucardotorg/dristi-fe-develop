"use client";

import { useTranslations } from "next-intl";

import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { Badge } from "@/components/ui/badge";
import { formatCaseDate } from "@/lib/cases/types";
import { dscExpired } from "@/lib/citizen-settings/account";
import { todayIso } from "@/lib/filing/format";

import { useCitizenAccountSettings } from "./use-citizen-account-settings";
import { CitizenSettingsSignatureAction } from "./citizen-settings-signature-action";

/**
 * The DSC this account signs with, when it signs with one ("once they have set up their
 * DSC in the system", SGM-05). The method is still chosen at each signing; this keeps
 * only which certificate is the account's. Set up, replace and remove sit beside the
 * heading.
 */
export function CitizenSettingsSignature() {
  const t = useTranslations();
  const [settings] = useCitizenAccountSettings();
  const dsc = settings.dsc;
  if (!dsc) {
    return (
      <SettingsCard sectionTitle action={<CitizenSettingsSignatureAction />}>
        <SettingsRow label={t("citizenSettingsSignature_status")}>
          <span className="text-muted-foreground">{t("citizenSettingsSignature_notSetUp")}</span>
        </SettingsRow>
      </SettingsCard>
    );
  }
  const expired = dscExpired(dsc, todayIso());
  return (
    <SettingsCard sectionTitle action={<CitizenSettingsSignatureAction />}>
      <SettingsRow label={t("citizenSettingsSignature_status")}>
        <Badge variant={expired ? "destructive" : "success"}>
          {expired ? t("citizenSettingsSignature_expired") : t("citizenSettingsSignature_ready")}
        </Badge>
      </SettingsRow>
      <SettingsRow label={t("citizenSettingsSignature_issuedTo")}>{dsc.holder}</SettingsRow>
      <SettingsRow label={t("citizenSettingsSignature_issuedBy")}>{dsc.issuer}</SettingsRow>
      <SettingsRow label={t("citizenSettingsSignature_validUntil")}>
        {formatCaseDate(dsc.validTo)}
      </SettingsRow>
    </SettingsCard>
  );
}
