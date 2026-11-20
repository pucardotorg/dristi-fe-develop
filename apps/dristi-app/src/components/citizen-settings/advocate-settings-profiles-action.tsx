"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { useProfile } from "@/components/shell/profile";
import { Button } from "@/components/ui/button";

/** Beside the Profiles heading: the switch the rail's account menu also offers. */
export function AdvocateSettingsProfilesAction() {
  const t = useTranslations();
  const router = useRouter();
  const { setProfileRole } = useProfile();
  return (
    <Button
      type="button"
      onClick={() => {
        // As the rail's switch does: the litigant profile opens on its own home.
        setProfileRole("litigant");
        router.push("/home");
      }}
    >
      {t("advocateSettingsProfilesAction_switchToLitigant")}
    </Button>
  );
}
