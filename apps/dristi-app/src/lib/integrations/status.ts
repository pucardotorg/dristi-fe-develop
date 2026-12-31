/**
 * Whether each outside service the app depends on is working, as Settings shows it.
 *
 * Pure: the list comes from the feature's repository (`data/`, read through
 * `use-integration-status.ts`); the sandbox answers with a sample of the Kerala Services
 * Status dashboard until engineering connects the real feed.
 */

export type IntegrationId = "email" | "e-payment" | "e-sign" | "icops" | "sms";

/** Working; working but slow or failing some calls; not working at all. */
export type IntegrationState = "operational" | "degraded" | "down";

export type IntegrationStatus = {
  id: IntegrationId;
  state: IntegrationState;
  /** When the feed last checked it, as an ISO timestamp. */
  checkedAt: string;
};

export type StatusSummary = {
  total: number;
  operational: number;
  degraded: number;
  down: number;
};

const ATTENTION: Record<IntegrationState, number> = { down: 0, degraded: 1, operational: 2 };

/** Problems first, so a service that is down is the first row anyone reads. */
export function byAttention(list: readonly IntegrationStatus[]): IntegrationStatus[] {
  return [...list].sort((a, b) => ATTENTION[a.state] - ATTENTION[b.state]);
}

/** The services that are down or degraded, problems first: one banner line each. */
export function inTrouble(list: readonly IntegrationStatus[]): IntegrationStatus[] {
  return byAttention(list).filter((item) => item.state !== "operational");
}

/**
 * The banner's first line: one service by name, or how many, so it stays one line however
 * many go down (owner, 2026-12-09, option A). "All down" and "mixed" are told apart
 * because "3 services are down" would be untrue of a degraded one.
 */
/** A state that puts a service in the banner. */
export type TroubleState = Exclude<IntegrationState, "operational">;

export type TroubleHeadline =
  | { kind: "one"; item: IntegrationStatus & { state: TroubleState } }
  | { kind: "all-down"; count: number }
  | { kind: "mixed"; count: number };

export function troubleHeadline(
  troubled: readonly IntegrationStatus[],
): TroubleHeadline | undefined {
  const [first] = troubled;
  if (!first) return undefined;
  if (troubled.length === 1) {
    // A list that is not `inTrouble`'s can still hold an operational service.
    return first.state === "operational"
      ? undefined
      : { kind: "one", item: { ...first, state: first.state } };
  }
  const allDown = troubled.every((item) => item.state === "down");
  return { kind: allDown ? "all-down" : "mixed", count: troubled.length };
}

/** Another route to the same job while a service has trouble. */
export type IntegrationWorkaround = "otp-by-sms" | "otp-by-email" | "sign-on-paper";

/** How the person reading signs in: citizens by OTP, court staff by username and password. */
export type IntegrationSignIn = "otp" | "password";

/**
 * What someone can do instead, only where the app already offers that route (owner,
 * 2026-12-07, option B). Login OTP goes out by email and SMS, so one stands in for the
 * other while it is working; court staff sign in with a password, so the OTP route is no
 * route for them (stakeholder review C9, 9 Dec 2026). Every signing window takes a
 * paper-signed upload. e-Payment and iCoPS have no route in the app yet, so they name none
 * (docs/product/open-questions.md).
 */
export function workaroundFor(
  id: IntegrationId,
  list: readonly IntegrationStatus[],
  signIn: IntegrationSignIn = "otp",
): IntegrationWorkaround | undefined {
  const working = (other: IntegrationId) =>
    list.some((item) => item.id === other && item.state === "operational");
  switch (id) {
    case "email":
      return signIn === "otp" && working("sms") ? "otp-by-sms" : undefined;
    case "sms":
      return signIn === "otp" && working("email") ? "otp-by-email" : undefined;
    case "e-sign":
      return "sign-on-paper";
    case "e-payment":
    case "icops":
      return undefined;
  }
}

export function summarise(list: readonly IntegrationStatus[]): StatusSummary {
  const count = (state: IntegrationState) => list.filter((item) => item.state === state).length;
  return {
    total: list.length,
    operational: count("operational"),
    degraded: count("degraded"),
    down: count("down"),
  };
}

/** The state the whole list is in: its worst service. */
export function overallState(summary: StatusSummary): IntegrationState {
  if (summary.down > 0) return "down";
  if (summary.degraded > 0) return "degraded";
  return "operational";
}

/** The most recent check across the list. */
export function lastChecked(list: readonly IntegrationStatus[]): string | undefined {
  return list.reduce<string | undefined>(
    (latest, item) => (!latest || item.checkedAt > latest ? item.checkedAt : latest),
    undefined,
  );
}

const IST_TIME = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

/** "1:00 AM": the dashboard shows times in IST, so Settings does too. */
export function formatCheckedTime(iso: string): string {
  return IST_TIME.format(new Date(iso));
}
