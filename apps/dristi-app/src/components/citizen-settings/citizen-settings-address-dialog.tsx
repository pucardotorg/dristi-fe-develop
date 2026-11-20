"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { AddressFields } from "@/components/filing/address-fields";
import { FieldPolicyProvider, type FieldPolicy } from "@/components/filing/field-policy";
import { notify } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { MessageKey } from "@/i18n/messages";
import {
  addressProblems,
  EMPTY_ADDRESS,
  trimAddress,
  type AddressField,
} from "@/lib/citizen-settings/account";
import type { Address } from "@/lib/citizen-settings/types";

import { useCitizenAccountSettings } from "./use-citizen-account-settings";

/** Where the address sits for `AddressFields`, so a problem shows under its own field. */
const NAME = "address";

const PROBLEM_MESSAGE: Record<AddressField, MessageKey> = {
  line1: "citizenSettingsAddressDialog_enterTheAddressLine",
  city: "citizenSettingsAddressDialog_enterTheCityOrTown",
  pin: "citizenSettingsAddressDialog_enterThe6DigitPinCode",
  district: "citizenSettingsAddressDialog_enterTheDistrict",
  state: "citizenSettingsAddressDialog_chooseTheState",
};

/** Which address: the litigant's own, or the advocate profile's chamber. */
export type AddressSetting = "address" | "chamberAddress";

const TITLE: Record<AddressSetting, { add: MessageKey; edit: MessageKey }> = {
  address: {
    add: "citizenSettingsAddressDialog_addAddress",
    edit: "citizenSettingsAddressDialog_editAddress",
  },
  chamberAddress: {
    add: "citizenSettingsAddressDialog_addChamberAddress",
    edit: "citizenSettingsAddressDialog_editChamberAddress",
  },
};

type CitizenSettingsAddressDialogProps = {
  field: AddressSetting;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * An address of the account's, with the filing form's fields: the PIN code fills the district
 * and state. An entry window: a click outside does not close it.
 */
export function CitizenSettingsAddressDialog({
  field,
  open,
  onOpenChange,
}: CitizenSettingsAddressDialogProps) {
  const t = useTranslations();
  const [settings] = useCitizenAccountSettings();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-lg"
        aria-describedby={undefined}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{settings[field] ? t(TITLE[field].edit) : t(TITLE[field].add)}</DialogTitle>
        </DialogHeader>
        <AddressForm
          field={field}
          initial={settings[field] ?? EMPTY_ADDRESS}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

type AddressFormProps = { field: AddressSetting; initial: Address; onDone: () => void };

function AddressForm({ field, initial, onDone }: AddressFormProps) {
  const t = useTranslations();
  const [, update] = useCitizenAccountSettings();
  const [address, setAddress] = React.useState(initial);
  const [tried, setTried] = React.useState(false);
  const problems = tried ? addressProblems(address) : [];

  const policy: FieldPolicy = {
    step: null,
    issueAt: (_instance, name) => {
      const problem = problems.find((each) => `${NAME}.${each}` === name);
      return problem ? t(PROBLEM_MESSAGE[problem]) : null;
    },
    lockedAt: () => null,
    countFor: () => 0,
  };

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (addressProblems(address).length > 0) return;
    update((settings) => ({ ...settings, [field]: trimAddress(address) }));
    notify.success(t("citizenSettingsAddressDialog_addressSaved"));
    onDone();
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <FieldPolicyProvider value={policy}>
        <AddressFields
          value={address}
          onChange={setAddress}
          name={NAME}
          idPrefix="settings-address"
        />
      </FieldPolicyProvider>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          {t("common_cancel")}
        </Button>
        <Button type="submit">{t("citizenSettingsAddressDialog_saveAddress")}</Button>
      </DialogFooter>
    </form>
  );
}
