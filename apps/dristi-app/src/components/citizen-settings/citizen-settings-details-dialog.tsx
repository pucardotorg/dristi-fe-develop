"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { AddressFields } from "@/components/filing/address-fields";
import { FieldPolicyProvider, type FieldPolicy } from "@/components/filing/field-policy";
import { notify } from "@/components/feedback";
import { useLocale } from "@/components/shell/locale";
import { SettingsLockedField } from "@/components/settings/settings-locked-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MessageKey } from "@/i18n/messages";
import { mobileDisplayValue } from "@/lib/cases/witnesses";
import {
  applyOwnDetails,
  EMPTY_ADDRESS,
  ownDetailsChanges,
  ownDetailsProblems,
  type AddressField,
  type OwnDetails,
  type OwnDetailsInput,
} from "@/lib/citizen-settings/account";
import type { OfficialIdType } from "@/lib/citizen-settings/types";
import { todayIso } from "@/lib/filing/format";
import { idUpload } from "@/lib/join/content";
import { pick } from "@/lib/onboarding/content";
import { cn } from "@/lib/utils";

import { DIALOG_THIN_SCROLLBAR } from "./dialog-scrollbar";
import { DocumentFileField } from "./document-file-field";
import {
  saveAccountName,
  saveClerkName,
  useCitizenAccountSettings,
  useCitizenProfile,
} from "./use-citizen-account-settings";

/** Whose Profile: the litigant's has an address and an ID; the clerk's has neither. */
export type OwnDetailsProfile = "litigant" | "clerk";

/** Where the address sits for `AddressFields`, so a problem shows under its own field. */
const ADDRESS = "address";

const ADDRESS_PROBLEM: Record<AddressField, MessageKey> = {
  line1: "citizenSettingsDetailsDialog_enterTheAddressLine",
  city: "citizenSettingsDetailsDialog_enterTheCityOrTown",
  pin: "citizenSettingsDetailsDialog_enterThe6DigitPinCode",
  district: "citizenSettingsDetailsDialog_enterTheDistrict",
  state: "citizenSettingsDetailsDialog_chooseTheState",
};

const ID_TYPES = Object.keys(idUpload.idTypes).filter(
  (value): value is OfficialIdType => value in idUpload.idTypes,
);

type CitizenSettingsDetailsDialogProps = {
  profile: OwnDetailsProfile;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Edit account details for a profile no one approves: one window for everything on the
 * Profile card that can change, saved at once, as the advocate's is one window (fix list
 * A1). The mobile number is not in it (A3). An entry window: a click outside does not
 * close it.
 */
export function CitizenSettingsDetailsDialog({
  profile,
  open,
  onOpenChange,
}: CitizenSettingsDetailsDialogProps) {
  const t = useTranslations();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        pinned
        className="sm:max-w-lg"
        aria-describedby={undefined}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t("citizenSettingsDetailsDialog_editAccountDetails")}</DialogTitle>
        </DialogHeader>
        <DetailsForm profile={profile} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

/* The form mounts with the window, so it opens on the details as they are now. */
function DetailsForm({ profile, onDone }: { profile: OwnDetailsProfile; onDone: () => void }) {
  const t = useTranslations();
  const { locale } = useLocale();
  const person = useCitizenProfile();
  const [settings, update] = useCitizenAccountSettings();
  const litigant = profile === "litigant";
  const current: OwnDetails = {
    name: person.name,
    email: person.email,
    address: settings.address,
    idType: settings.officialId?.type,
  };
  const [name, setName] = React.useState(person.name);
  const [email, setEmail] = React.useState(person.email);
  const [address, setAddress] = React.useState(settings.address ?? EMPTY_ADDRESS);
  const [idType, setIdType] = React.useState<OfficialIdType | "">(settings.officialId?.type ?? "");
  const [file, setFile] = React.useState<File | null>(null);
  const [tried, setTried] = React.useState(false);

  const input: OwnDetailsInput = litigant
    ? { name, email, address, idType, idFileName: file?.name }
    : { name, email };
  const found = ownDetailsProblems(input, current);
  const problems = tried ? found : { fields: [], address: [] };
  const changed = ownDetailsChanges(input, current);
  const anything = changed.name || changed.email || changed.address || changed.id;
  const nothing = tried && !anything;

  const policy: FieldPolicy = {
    step: null,
    issueAt: (_instance, field) => {
      const problem = problems.address.find((each) => `${ADDRESS}.${each}` === field);
      return problem ? t(ADDRESS_PROBLEM[problem]) : null;
    },
    lockedAt: () => null,
    countFor: () => 0,
  };

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (found.fields.length > 0 || found.address.length > 0 || !anything) return;
    if (changed.name) (litigant ? saveAccountName : saveClerkName)(name);
    update((now) => applyOwnDetails(now, input, current, todayIso()));
    notify.success(t("citizenSettingsDetailsDialog_detailsSaved"));
    onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className={cn("flex flex-col gap-6", DIALOG_THIN_SCROLLBAR)}>
        <div className="flex flex-col gap-4">
          <Field data-invalid={problems.fields.includes("nameMissing")}>
            <FieldLabel>{t("citizenSettingsDetailsDialog_fullName")}</FieldLabel>
            <Input
              value={name}
              autoComplete="name"
              onChange={(event) => setName(event.target.value)}
            />
            {problems.fields.includes("nameMissing") ? (
              <FieldError>{t("citizenSettingsDetailsDialog_enterYourFullName")}</FieldError>
            ) : null}
          </Field>
          {/* Shown so it is plainly not forgotten, but read-only (fix list A3). */}
          <SettingsLockedField
            label={t("citizenSettingsDetailsDialog_mobileNumber")}
            value={mobileDisplayValue(person.mobile)}
            note={t("citizenSettingsDetailsDialog_usedToSignInCantChange")}
          />
          <Field data-invalid={problems.fields.includes("emailInvalid")}>
            <FieldLabel>{t("citizenSettingsDetailsDialog_email")}</FieldLabel>
            <Input
              type="email"
              value={email}
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
            />
            {problems.fields.includes("emailInvalid") ? (
              <FieldError>
                {t("citizenSettingsDetailsDialog_enterAnEmailLikeNameExample")}
              </FieldError>
            ) : null}
          </Field>
        </div>

        {litigant ? (
          <>
            <div className="border-t border-hairline pt-6">
              <FieldSet className="flex flex-col gap-4">
                <FieldLegend>{t("citizenSettingsDetailsDialog_address")}</FieldLegend>
                <FieldPolicyProvider value={policy}>
                  <AddressFields
                    value={address}
                    onChange={setAddress}
                    name={ADDRESS}
                    idPrefix="settings-address"
                  />
                </FieldPolicyProvider>
              </FieldSet>
            </div>

            <div className="border-t border-hairline pt-6">
              <FieldSet className="flex flex-col gap-4">
                <FieldLegend>{t("citizenSettingsDetailsDialog_officialId")}</FieldLegend>
                <Field data-invalid={problems.fields.includes("idTypeMissing")}>
                  <FieldLabel>{pick(idUpload.typeLabel, locale)}</FieldLabel>
                  <Select
                    value={idType}
                    onValueChange={(value) => {
                      const next = ID_TYPES.find((each) => each === value);
                      if (next) setIdType(next);
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={pick(idUpload.typePlaceholder, locale)} />
                    </SelectTrigger>
                    <SelectContent>
                      {ID_TYPES.map((value) => (
                        <SelectItem key={value} value={value}>
                          {pick(idUpload.idTypes[value], locale)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {problems.fields.includes("idTypeMissing") ? (
                    <FieldError>{t("citizenSettingsDetailsDialog_chooseTheTypeOfId")}</FieldError>
                  ) : null}
                </Field>
                <DocumentFileField
                  file={file}
                  onChange={setFile}
                  missing={problems.fields.includes("idFileMissing")}
                  missingMessage={t("citizenSettingsDetailsDialog_uploadTheIdDocument")}
                  label={
                    settings.officialId
                      ? t("citizenSettingsDetailsDialog_newIdDocument")
                      : t("citizenSettingsDetailsDialog_idDocument")
                  }
                  required={Boolean(idType) && idType !== current.idType}
                />
              </FieldSet>
            </div>
          </>
        ) : null}

        {nothing ? (
          <p role="status" className="text-caption font-normal text-muted-foreground">
            {t("citizenSettingsDetailsDialog_nothingHasChanged")}
          </p>
        ) : null}
      </DialogBody>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("common_cancel")}
        </Button>
        <Button type="submit">{t("citizenSettingsDetailsDialog_save")}</Button>
      </DialogFooter>
    </form>
  );
}
