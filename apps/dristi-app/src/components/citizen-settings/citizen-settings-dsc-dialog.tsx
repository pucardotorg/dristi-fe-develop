"use client";

import * as React from "react";
import { UsbIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { notify } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import {
  DescriptionDetails,
  DescriptionList,
  DescriptionRow,
  DescriptionTerm,
} from "@/components/ui/description-list";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { formatCaseDate } from "@/lib/cases/types";
import { sampleCertificate } from "@/lib/citizen-settings/account";
import type { DscCertificate } from "@/lib/citizen-settings/types";
import { todayIso } from "@/lib/filing/format";

import { focusCitizenSettingsHeading } from "./citizen-settings-heading";
import { useCitizenAccountSettings, useCitizenProfile } from "./use-citizen-account-settings";

type CitizenSettingsDscDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Set up a DSC in two steps: find the token on this computer, then check the certificate
 * it holds before keeping it. Multi-step, so a click outside does not close it.
 *
 * The token is not really read: the prototype has no signing utility to ask, so finding
 * one takes a moment and returns a sample certificate in the account holder's name.
 */
export function CitizenSettingsDscDialog({ open, onOpenChange }: CitizenSettingsDscDialogProps) {
  /* A first DSC swaps Set up DSC, which opened this window, for Replace. */
  const kept = React.useRef(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) kept.current = false;
        onOpenChange(next);
      }}
    >
      <DialogContent
        className="sm:max-w-md"
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          if (!kept.current) return;
          event.preventDefault();
          focusCitizenSettingsHeading();
        }}
      >
        <DscSteps
          onKept={() => {
            kept.current = true;
          }}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

const DETECT_MS = 900;

function DscSteps({ onKept, onDone }: { onKept: () => void; onDone: () => void }) {
  const t = useTranslations();
  const [, update] = useCitizenAccountSettings();
  const profile = useCitizenProfile();
  const [found, setFound] = React.useState<Omit<DscCertificate, "addedOn"> | null>(null);
  const [detecting, setDetecting] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function detect() {
    setDetecting(true);
    timer.current = setTimeout(() => {
      setDetecting(false);
      setFound(sampleCertificate(profile.name, todayIso()));
    }, DETECT_MS);
  }

  function keep(certificate: Omit<DscCertificate, "addedOn">) {
    update((settings) => ({ ...settings, dsc: { ...certificate, addedOn: todayIso() } }));
    notify.success(t("citizenSettingsDscDialog_dscSetUp"));
    onKept();
    onDone();
  }

  /* Once the token is found the heading says so, and Find again looks once more in the
     same window (stakeholder review A8, 9 Dec 2026). */
  function findAgain() {
    setFound(null);
    detect();
  }

  if (!found) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{t("citizenSettingsDscDialog_setUpDsc")}</DialogTitle>
          <DialogDescription>
            {t("citizenSettingsDscDialog_plugYourDscTokenIntoThis")}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-8 text-center">
          <UsbIcon aria-hidden className="size-8 text-muted-foreground" />
          <p className="text-body-compact text-pretty text-muted-foreground" aria-live="polite">
            {detecting
              ? t("citizenSettingsDscDialog_lookingForATokenOnThis")
              : t("citizenSettingsDscDialog_noTokenFoundYet")}
          </p>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            {t("common_cancel")}
          </Button>
          <Button type="button" onClick={detect} disabled={detecting}>
            {detecting ? <Spinner aria-hidden /> : null}
            {t("citizenSettingsDscDialog_findMyDsc")}
          </Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("citizenSettingsDscDialog_dscFound")}</DialogTitle>
      </DialogHeader>
      <DescriptionList aria-label={t("citizenSettingsDscDialog_certificate")}>
        <DescriptionRow>
          <DescriptionTerm>{t("citizenSettingsDscDialog_issuedTo")}</DescriptionTerm>
          <DescriptionDetails>{found.holder}</DescriptionDetails>
        </DescriptionRow>
        <DescriptionRow>
          <DescriptionTerm>{t("citizenSettingsDscDialog_issuedBy")}</DescriptionTerm>
          <DescriptionDetails>{found.issuer}</DescriptionDetails>
        </DescriptionRow>
        <DescriptionRow>
          <DescriptionTerm>{t("citizenSettingsDscDialog_serialNumber")}</DescriptionTerm>
          <DescriptionDetails className="tabular-nums">{found.serial}</DescriptionDetails>
        </DescriptionRow>
        <DescriptionRow>
          <DescriptionTerm>{t("citizenSettingsDscDialog_validUntil")}</DescriptionTerm>
          <DescriptionDetails>{formatCaseDate(found.validTo)}</DescriptionDetails>
        </DescriptionRow>
      </DescriptionList>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={findAgain}>
          {t("citizenSettingsDscDialog_findAgain")}
        </Button>
        <Button type="button" onClick={() => keep(found)}>
          {t("citizenSettingsDscDialog_useThisDsc")}
        </Button>
      </DialogFooter>
    </>
  );
}
