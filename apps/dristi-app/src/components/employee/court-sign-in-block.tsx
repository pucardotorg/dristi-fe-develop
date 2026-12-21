"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { EyeIcon, EyeOffIcon } from "lucide-react";

import { BrandLockup } from "@/components/brand-lockup";
import { CHARCOAL_PLATE } from "@/components/chrome/rail-plate";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { isAuthError, isIndianMobile } from "@/lib/auth";
import { allActions, deriveSeat } from "@/lib/court-roles/actions";
import { getCourtRolesRepository } from "@/lib/court-roles/data";
import { postingsOf, type Posting } from "@/lib/court-roles/postings";
import type { CourtIdentity } from "@/lib/court-roles/types";
import { IS_SANDBOX } from "@/lib/data/source";
import { landingAfterSignIn } from "@/lib/employee/landing";
import { useCourt } from "@/components/court/court-provider";
import { useFlags } from "@/components/flags/flags-provider";
import { setCourtSession } from "@/lib/employee/session";
import { useTranslations } from "next-intl";

/**
 * `/employee/login` — the court's own door.
 *
 * **One form, no role step.** An earlier version asked which seat you were signing in
 * as before it showed the fields. The owner cut it on 2026-09-14 for the reason it could
 * only have been cut by somebody who has watched a court work: staff sign in for each
 * other constantly — a bench clerk opens the magistrate's account to get a thing done —
 * and a screen that makes you declare a role first taxes every one of those sign-ins for
 * a fact the back end already holds. The number says which seat it is. The screen asks
 * for the number.
 *
 * **It authenticates for real now.** Sign-in runs through `getCourtRolesRepository()`
 * (`lib/court-roles/`): against the backend it is `POST /sessions/` with the mobile and
 * password, then `GET /court-roles/me/` for the courts the account may work in; in the
 * sandbox it is a demo account with any password. The screen is the same file either way
 * — the data source decides who answers. The courtroom picker reads straight off the
 * account's own establishments, so there is no free district-then-court picker (REG-35).
 *
 * **The court room is chosen at the door, from the account's own list.** A staff member
 * is mapped to one or more court rooms (REG-35) and picks which to work in. One room (or
 * an establishment-wide assignment with none to pick) signs straight in; several put up a
 * picker before the day starts (REG-36). The list is read, never edited (REG-38).
 *
 * **It does not look like the citizen sign-in, on purpose.** That screen's plate is the
 * deep-teal marketing canvas. This one is charcoal: `CHARCOAL_PLATE`, the exact ground
 * the bench's own rail is painted on, so the door is made of the same material as the
 * room behind it.
 *
 * Signing in lands on Today's hearings, which is where the court's day actually starts
 * (`landingAfterSignIn`), or the first screen this person's rail offers when it does not.
 */

/** What went wrong at the server, kept as a cause rather than a frozen message. */
type ServerError = "bad-credentials" | "no-access" | "no-features" | "unavailable";

export function CourtSignInBlock() {
  const t = useTranslations();
  const router = useRouter();
  /* Screens switched off for this deployment are not landed on (`landingAfterSignIn`). */
  const flags = useFlags();
  /* The state this deployment serves, as the rail reads it: it decides which queues exist. */
  const { court } = useCourt();

  const [mobile, setMobile] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [revealed, setRevealed] = React.useState(false);
  /* Which fields failed, not what the failure reads as — the same rule the citizen
     sign-in keeps, so a message is never frozen into the state that produced it. */
  const [touched, setTouched] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [serverError, setServerError] = React.useState<ServerError | null>(null);

  /* Set once sign-in succeeds and a courtroom is still to be picked. Until then the
     credentials form stands; after it, the picker. */
  const [identity, setIdentity] = React.useState<CourtIdentity | null>(null);
  const [postings, setPostings] = React.useState<Posting[]>([]);
  const [postingId, setPostingId] = React.useState<string | null>(null);

  const badMobile = touched && !isIndianMobile(mobile);
  const badPassword = touched && !password;

  /** Take the seat the account's actions describe and enter the chosen court. */
  function enter(account: CourtIdentity, posting: Posting): void {
    const role = deriveSeat(account.establishments);
    const landing = landingAfterSignIn({
      role,
      court,
      actions: [...allActions(account.establishments)],
      flags,
    });
    if (!landing) {
      // The account has court access, but no screen its role uses in this court is switched
      // on in this release: say so on the form rather than land on a screen that is not
      // there (intended for RC1).
      setIdentity(null);
      setServerError("no-features");
      return;
    }
    setCourtSession({
      username: account.mobile,
      name: account.name,
      role,
      district: posting.district,
      court: posting.court,
    });
    router.push(landing);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    setServerError(null);
    if (!isIndianMobile(mobile) || !password) return;

    setPending(true);
    try {
      const account = await getCourtRolesRepository().signIn(mobile, password);
      const posts = postingsOf(account.establishments);
      setPending(false);
      if (posts.length === 0) {
        // Authenticated, but no court role assigned anywhere.
        setServerError("no-access");
        return;
      }
      if (posts.length === 1) {
        enter(account, posts[0]);
        return;
      }
      // Several courts: hold the identity and show the picker.
      setIdentity(account);
      setPostings(posts);
      setPostingId(posts[0].id);
    } catch (error) {
      setPending(false);
      setServerError(
        isAuthError(error) && error.code === "invalid-credentials"
          ? "bad-credentials"
          : "unavailable",
      );
    }
  }

  function continueToCourt() {
    if (!identity) return;
    const posting = postings.find((item) => item.id === postingId) ?? postings[0];
    enter(identity, posting);
  }

  const picking = identity !== null && postings.length > 1;

  return (
    <div className="grid min-h-dvh grid-cols-1 grid-rows-[1fr_auto] lg:h-dvh lg:min-h-0 lg:grid-cols-[4fr_5fr] lg:overflow-hidden">
      {/* The bench's own charcoal (`rail-plate.ts`), warmed by the court's own teal
          rising from the foot of the plate. Desktop only, like the citizen plate. */}
      <aside
        style={
          {
            ...CHARCOAL_PLATE.vars,
            "--court-plate": "color-mix(in srgb, var(--sidebar) 58%, #000)",
            background:
              "radial-gradient(85% 65% at 18% 106%, color-mix(in srgb, var(--rail-avatar) 58%, transparent) 0%, transparent 58%), linear-gradient(165deg, var(--court-plate) 0%, var(--court-plate) 44%, color-mix(in srgb, var(--brand-canvas) 78%, var(--court-plate)) 100%)",
          } as React.CSSProperties
        }
        className="relative hidden overflow-hidden px-12 py-12 text-(--sidebar-foreground) lg:row-span-2 lg:flex lg:flex-col"
      >
        <BrandLockup onDark className="relative h-12" />

        <div className="relative flex flex-1 flex-col justify-center gap-4">
          <h2 className="text-title-l font-semibold tracking-tight text-balance sm:text-display-s">
            {t("courtSignInBlock_everyStageOfACaseOn")}
          </h2>
          <p className="max-w-md text-body text-(--rail-muted)">
            {t("courtSignInBlock_secureAccessForTheMagistratesBench")}
          </p>
        </div>
      </aside>

      {/* Form column. */}
      <div className="relative flex flex-col lg:col-start-2 lg:min-h-0">
        <header className="sticky top-0 z-30 flex shrink-0 items-center justify-between gap-4 border-b border-hairline bg-background px-6 py-4 lg:hidden">
          <BrandLockup className="h-8" />
        </header>

        <main className="flex flex-1 items-start justify-center overflow-y-auto px-6 pt-8 pb-12 lg:min-h-0 lg:items-center lg:px-12 lg:py-12">
          <div className="mx-auto flex w-full max-w-100 flex-col gap-6">
            <div className="flex flex-col items-center gap-2 text-center">
              <h1 className="text-title-s text-balance font-semibold sm:text-title">
                {picking
                  ? t("courtSignInBlock_chooseYourCourtRoom")
                  : t("courtSignInBlock_signInToYourCourtAccount")}
              </h1>
              <p className="text-body-compact text-muted-foreground sm:text-body">
                {picking
                  ? t("courtSignInBlock_pickTheCourtRoomYouAreWorkingIn")
                  : t("courtSignInBlock_useTheNumberTheCourtRegistered")}
              </p>
            </div>

            {picking ? (
              <div className="flex flex-col gap-4">
                <Field>
                  <FieldLabel htmlFor="court-room">{t("courtSignInBlock_courtRoom")}</FieldLabel>
                  <Select value={postingId ?? undefined} onValueChange={setPostingId}>
                    <SelectTrigger id="court-room" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {postings.map((posting) => (
                        <SelectItem key={posting.id} value={posting.id}>
                          {posting.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldDescription>
                    {t("courtSignInBlock_youCoverLengthCourtRoomsPick", {
                      length: String(postings.length),
                    })}
                  </FieldDescription>
                </Field>
                <Button type="button" size="lg" className="w-full" onClick={continueToCourt}>
                  {t("courtSignInBlock_continue")}
                </Button>
              </div>
            ) : (
              <form onSubmit={submit} noValidate className="flex flex-col gap-4">
                <Field data-invalid={badMobile}>
                  <FieldLabel htmlFor="court-mobile">
                    {t("courtSignInBlock_mobileNumber")}
                  </FieldLabel>
                  <InputGroup>
                    <InputGroupAddon align="inline-start">
                      <span className="text-muted-foreground">+91</span>
                    </InputGroupAddon>
                    <InputGroupInput
                      id="court-mobile"
                      name="mobile"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="username"
                      maxLength={10}
                      autoFocus
                      placeholder={t("courtSignInBlock_enterYourMobileNumber")}
                      value={mobile}
                      onChange={(event) => {
                        setMobile(event.target.value.replace(/\D/g, "").slice(0, 10));
                        setTouched(false);
                        setServerError(null);
                      }}
                    />
                  </InputGroup>
                  <FieldError>
                    {badMobile ? t("courtSignInBlock_enterAValidMobileNumber") : null}
                  </FieldError>
                </Field>

                <Field data-invalid={badPassword}>
                  <FieldLabel htmlFor="court-password">{t("courtSignInBlock_password")}</FieldLabel>
                  <InputGroup>
                    <InputGroupInput
                      id="court-password"
                      name="password"
                      type={revealed ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder={t("courtSignInBlock_enterYourPassword")}
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setTouched(false);
                        setServerError(null);
                      }}
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        size="icon-sm"
                        aria-label={
                          revealed
                            ? t("courtSignInBlock_hidePassword")
                            : t("courtSignInBlock_showPassword")
                        }
                        aria-pressed={revealed}
                        onClick={() => setRevealed((value) => !value)}
                      >
                        {revealed ? <EyeOffIcon aria-hidden /> : <EyeIcon aria-hidden />}
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                  <FieldError>
                    {badPassword ? t("courtSignInBlock_enterYourPasswordSentence") : null}
                  </FieldError>
                </Field>

                {serverError ? (
                  <p role="alert" className="text-body-compact text-destructive">
                    {serverError === "bad-credentials"
                      ? t("courtSignInBlock_thatNumberOrPasswordIsNotRight")
                      : serverError === "no-access"
                        ? t("courtSignInBlock_noCourtAccessForThisAccount")
                        : serverError === "no-features"
                          ? t("courtSignInBlock_noFeaturesForYourRoleYet")
                          : t("courtSignInBlock_couldNotReachTheCourtService")}
                  </p>
                ) : null}

                <Button type="submit" size="lg" className="w-full" disabled={pending}>
                  {pending ? t("courtSignInBlock_signingIn") : t("courtSignInBlock_signIn")}
                </Button>
              </form>
            )}

            {picking ? null : <PrototypeAccounts onPick={setMobile} />}
          </div>
        </main>
      </div>

      <footer
        aria-label={t("courtSignInBlock_aboutThisSite")}
        className="flex flex-wrap items-center justify-center gap-x-2 border-t border-border px-6 py-2 text-caption text-muted-foreground lg:col-start-2 lg:px-12"
      >
        {[
          { label: t("courtSignInBlock_termsOfUse"), href: "/terms" },
          { label: t("courtSignInBlock_privacy"), href: "/privacy" },
          { label: t("courtSignInBlock_support"), href: "/support" },
        ].map((item, index) => (
          <span key={item.href} className="flex items-center gap-2">
            {index > 0 ? <span aria-hidden>·</span> : null}
            <Button variant="link" asChild className="h-10 px-0 text-caption text-muted-foreground">
              <a href={item.href}>{item.label}</a>
            </Button>
          </span>
        ))}
      </footer>
    </div>
  );
}

/** One demo account the sandbox knows, by mobile number and the seat it signs in as. */
const DEMO_ACCOUNTS: { mobile: string; label: string }[] = [
  { mobile: "9811100002", label: "Scrutiny officer" },
  { mobile: "9811100003", label: "Case registerer" },
  { mobile: "9811100004", label: "Officer + registerer" },
];

/**
 * Scaffolding, and labelled as such — shown only in the sandbox (`IS_SANDBOX`), where any
 * password works and the numbers below are the only ones that sign in. Against the
 * backend there is a real directory, so no shortcut is offered.
 *
 * Each button fills the number and nothing else, so the form above it stays the whole of
 * the sign-in — a shortcut past typing, not a step on the way in. The numbers match the
 * backend's seeded demo accounts, so the same ones sign in there too.
 */
function PrototypeAccounts({ onPick }: { onPick: (mobile: string) => void }) {
  const t = useTranslations();
  if (!IS_SANDBOX) return null;
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-surface-sunken p-4">
      <p className="text-caption text-muted-foreground">
        {t("courtSignInBlock_prototypeAnyPasswordWorksDemoAccounts")}
      </p>
      <div className="flex flex-wrap gap-2">
        {DEMO_ACCOUNTS.map((account) => (
          <Button
            key={account.mobile}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onPick(account.mobile)}
          >
            {account.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
