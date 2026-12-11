"use client";

import * as React from "react";
import { LogInIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { ChromeAlertDialogContent } from "@/components/chrome/app-chrome";
import { ConfirmMark } from "@/components/feedback";
import { useCitizenSignOut } from "@/components/shell/use-citizen-sign-out";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { signInAgainPath, watchSessionEnd } from "@/lib/auth";

/**
 * "Your session has ended", once, over whatever the person was doing, the first time any
 * backend call finds their sign-in gone (`watchSessionEnd`). Mounted once in the signed-in
 * shell, so every screen gets it without handling an expired session itself.
 *
 * It is a gate, not news and not a failure, so its mark is neutral and shows the act:
 * signing in. It has one way out. Closing it would leave a page on which every action
 * fails again, so Escape and the backdrop do nothing. Signing in again clears this
 * browser's sign-in state the way Sign out does, then opens the sign-in set to come back
 * to this page. Whatever the page had already saved is there on return; nothing here
 * promises more, because unsaved input on a page without autosave is not kept.
 */
export function SessionEndedDialog() {
  const t = useTranslations();
  const [ended, setEnded] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const signOutAndLeave = useCitizenSignOut();
  const signInButton = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => watchSessionEnd(() => setEnded(true)), []);

  async function signInAgain() {
    setLeaving(true);
    const here = `${window.location.pathname}${window.location.search}`;
    await signOutAndLeave({ reload: signInAgainPath(here) });
  }

  return (
    <AlertDialog open={ended}>
      <ChromeAlertDialogContent
        // Radix puts focus on an alert dialog's Cancel, and this one has none: without
        // this, focus would stay on the page behind it.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          signInButton.current?.focus({ preventScroll: true });
        }}
      >
        <AlertDialogHeader>
          <ConfirmMark icon={LogInIcon} />
          <AlertDialogTitle>{t("sessionEndedDialog_title")}</AlertDialogTitle>
          <AlertDialogDescription>{t("sessionEndedDialog_description")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction ref={signInButton} onClick={signInAgain} disabled={leaving}>
            {t("sessionEndedDialog_signInAgain")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </ChromeAlertDialogContent>
    </AlertDialog>
  );
}
