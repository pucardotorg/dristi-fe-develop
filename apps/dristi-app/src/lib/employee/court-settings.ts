/**
 * What a court login's Settings page holds — which sections, in which groups, for which
 * seat.
 *
 * Personal settings for a court login, not court configuration: roles and courtrooms are
 * shown and never edited here (`RLE-03`, `REG-38`: "There is no self-service"). Court-wide
 * configuration is a separate entry, not built yet.
 *
 * Which sections a seat gets is read from the roles its state gives it (`seat-roles.ts`),
 * never from the seat's name (`RLE-08`). The Digital signature section goes to a seat that
 * signs; the cause-list columns to a seat that works the cause list.
 */

import type { MessageKey } from "@/i18n/messages";
import type { CourtId } from "@/lib/court/profiles";

import type { CourtRole } from "./content";
import type { ProblemTopic } from "./court-account-settings";
import { rolesOf, type StaffRole } from "./seat-roles";

export type CourtSettingsSectionId =
  | "profile"
  | "courtrooms"
  | "security"
  | "signature"
  | "shortcuts"
  | "preferences"
  | "workspace"
  | "help"
  | "legal";

export type CourtSettingsGroup = "account" | "work" | "help";

export type CourtSettingsSection = {
  id: CourtSettingsSectionId;
  group: CourtSettingsGroup;
  label: MessageKey;
};

/** Every section, in menu order. */
const SECTIONS: readonly CourtSettingsSection[] = [
  { id: "profile", group: "account", label: "courtSettings_profile" },
  { id: "courtrooms", group: "account", label: "courtSettings_courtroomsAndRoles" },
  { id: "security", group: "account", label: "courtSettings_signInAndSecurity" },
  { id: "signature", group: "account", label: "courtSettings_digitalSignature" },
  /* Language and email updates: one setting each, so one section (owner, 2026-11-20). */
  { id: "preferences", group: "account", label: "courtSettings_preferences" },
  { id: "shortcuts", group: "work", label: "courtSettings_shortcuts" },
  { id: "workspace", group: "work", label: "courtSettings_workspace" },
  { id: "help", group: "help", label: "courtSettings_helpAndSupport" },
  { id: "legal", group: "help", label: "courtSettings_legal" },
];

export const COURT_SETTINGS_GROUPS: readonly CourtSettingsGroup[] = ["account", "work", "help"];

export const COURT_SETTINGS_GROUP_LABEL: Record<CourtSettingsGroup, MessageKey> = {
  account: "courtSettings_groupAccount",
  work: "courtSettings_groupWork",
  help: "courtSettings_groupHelp",
};

/** court-roles §2, as a person reads their own roles. */
export const STAFF_ROLE_LABEL: Record<StaffRole, MessageKey> = {
  "account-approver": "courtSettings_roleAccountApprover",
  "scrutiny-officer": "courtSettings_roleScrutinyOfficer",
  "case-registerer": "courtSettings_roleCaseRegisterer",
  "order-drafter": "courtSettings_roleOrderDrafter",
  "order-data-filler": "courtSettings_roleOrderDataFiller",
  "next-hearing-setter": "courtSettings_roleNextHearingSetter",
  "order-signer": "courtSettings_roleOrderSigner",
  "hearing-controller": "courtSettings_roleHearingController",
  "application-onboarder": "courtSettings_roleApplicationOnboarder",
  "envelope-receiver": "courtSettings_roleEnvelopeReceiver",
  "process-signer": "courtSettings_roleProcessSigner",
  "process-dispatcher": "courtSettings_roleProcessDispatcher",
  "process-reporter": "courtSettings_roleProcessReporter",
  "evidence-marker": "courtSettings_roleEvidenceMarker",
  "a-diary-editor": "courtSettings_roleADiaryEditor",
  "a-diary-signer": "courtSettings_roleADiarySigner",
};

/** What a reported problem is about, as the report form offers it. */
export const PROBLEM_TOPIC_LABEL: Record<ProblemTopic, MessageKey> = {
  "signing-in": "courtSettings_topicSigningIn",
  hearings: "courtSettings_topicHearings",
  orders: "courtSettings_topicOrders",
  signing: "courtSettings_topicSigning",
  process: "courtSettings_topicProcess",
  other: "courtSettings_topicOther",
};

const SIGNING_ROLES: readonly StaffRole[] = ["order-signer", "process-signer", "a-diary-signer"];
const CAUSE_LIST_ROLES: readonly StaffRole[] = [
  "hearing-controller",
  "next-hearing-setter",
  "order-drafter",
];

function holdsAny(seat: CourtRole, court: CourtId, roles: readonly StaffRole[]): boolean {
  return rolesOf(seat, court).some((role) => roles.includes(role));
}

/** Whether this seat signs anything, and so has a signature to set up (SGN-05). */
export function seatSigns(seat: CourtRole, court: CourtId): boolean {
  return holdsAny(seat, court, SIGNING_ROLES);
}

/** Whether this seat writes orders and statements, where text shortcuts are used. */
export function seatWritesOrders(seat: CourtRole, court: CourtId): boolean {
  return rolesOf(seat, court).includes("order-drafter");
}

/** Whether this seat works the cause list, whose columns are kept per seat (CLS-04). */
export function seatWorksCauseList(seat: CourtRole, court: CourtId): boolean {
  return holdsAny(seat, court, CAUSE_LIST_ROLES);
}

/** The sections this seat's Settings shows, in menu order. */
export function courtSettingsSections(
  seat: CourtRole,
  court: CourtId,
): readonly CourtSettingsSection[] {
  return SECTIONS.filter((section) => section.id !== "signature" || seatSigns(seat, court));
}

/**
 * The section to open: the one asked for when this seat has it, otherwise the first. A
 * link to Digital signature followed from a seat that does not sign lands on Profile.
 */
export function courtSettingsSectionFor(
  requested: string | undefined,
  sections: readonly CourtSettingsSection[],
): CourtSettingsSectionId {
  const found = sections.find((section) => section.id === requested);
  return (found ?? sections[0] ?? SECTIONS[0]).id;
}
