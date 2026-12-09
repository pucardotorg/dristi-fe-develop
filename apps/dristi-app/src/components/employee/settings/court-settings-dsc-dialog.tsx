"use client";

import * as React from "react";
import { UsbIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  useCourtAccountSettings,
  useCourtProfile,
} from "@/components/employee/use-court-account-settings";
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
import { sampleCertificate, type DscCertificate } from "@/lib/employee/court-account-settings";
import { formatListingDate } from "@/lib/employee/hearings";
import { todayIsoDay } from "@/lib/employee/sign-process";

import { focusCourtSettingsHeading } from "./court-settings-heading";

type CourtSettingsDscDialogProps = {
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
export function CourtSettingsDscDialog({ open, onOpenChange }: CourtSettingsDscDialogProps) {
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
          focusCourtSettingsHeading();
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

type DscStepsProps = {
  onKept: () => void;
  onDone: () => void;
};

function DscSteps({ onKept, onDone }: DscStepsProps) {
  const t = useTranslations();
  const [, update] = useCourtAccountSettings();
  const profile = useCourtProfile();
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
      setFound(sampleCertificate(profile.name, todayIsoDay()));
    }, DETECT_MS);
  }

  function keep(certificate: Omit<DscCertificate, "addedOn">) {
    update((settings) => ({ ...settings, dsc: { ...certificate, addedOn: todayIsoDay() } }));
    notify.success(t("courtSettingsDscDialog_dscSetUp"));
    onKept();
    onDone();
  }

  /* Once the token is found the heading says so, and Find again looks once more in the
     same window (stakeholder review C5, 9 Dec 2026). */
  function findAgain() {
    setFound(null);
    detect();
  }

  if (!found) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{t("courtSettingsDscDialog_setUpDsc")}</DialogTitle>
          <DialogDescription>
            {t("courtSettingsDscDialog_plugYourDscTokenIntoThis")}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-8 text-center">
          <UsbIcon aria-hidden className="size-8 text-muted-foreground" />
          <p className="text-body-compact text-pretty text-muted-foreground" aria-live="polite">
            {detecting
              ? t("courtSettingsDscDialog_lookingForATokenOnThis")
              : t("courtSettingsDscDialog_noTokenFoundYet")}
          </p>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone}>
            {t("common_cancel")}
          </Button>
          <Button type="button" onClick={detect} disabled={detecting}>
            {detecting ? <Spinner aria-hidden /> : null}
            {t("courtSettingsDscDialog_findMyDsc")}
          </Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("courtSettingsDscDialog_dscFound")}</DialogTitle>
      </DialogHeader>
      <DescriptionList aria-label={t("courtSettingsDscDialog_certificate")}>
        <DescriptionRow>
          <DescriptionTerm>{t("courtSettingsDscDialog_issuedTo")}</DescriptionTerm>
          <DescriptionDetails>{found.holder}</DescriptionDetails>
        </DescriptionRow>
        <DescriptionRow>
          <DescriptionTerm>{t("courtSettingsDscDialog_issuedBy")}</DescriptionTerm>
          <DescriptionDetails>{found.issuer}</DescriptionDetails>
        </DescriptionRow>
        <DescriptionRow>
          <DescriptionTerm>{t("courtSettingsDscDialog_serialNumber")}</DescriptionTerm>
          <DescriptionDetails className="tabular-nums">{found.serial}</DescriptionDetails>
        </DescriptionRow>
        <DescriptionRow>
          <DescriptionTerm>{t("courtSettingsDscDialog_validUntil")}</DescriptionTerm>
          <DescriptionDetails>{formatListingDate(found.validTo)}</DescriptionDetails>
        </DescriptionRow>
      </DescriptionList>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={findAgain}>
          {t("courtSettingsDscDialog_findAgain")}
        </Button>
        <Button type="button" onClick={() => keep(found)}>
          {t("courtSettingsDscDialog_useThisDsc")}
        </Button>
      </DialogFooter>
    </>
  );
}
