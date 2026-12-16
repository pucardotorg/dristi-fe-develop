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
 * signs. No Workspace section: cause-list columns live on the cause list itself (design
 * review, 2026-11-20).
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
  | "templates"
  | "shortcuts"
  | "preferences"
  | "report"
  | "integrations";

export type CourtSettingsGroup = "account" | "work" | "help";

export type CourtSettingsSection = {
  id: CourtSettingsSectionId;
  group: CourtSettingsGroup;
  label: MessageKey;
};

/**
 * A menu item that opens another page instead of a section. The menu marks it with an
 * arrow, so a click that leaves Settings is never mistaken for one that fills the centre
 * (design review, 2026-11-20).
 */
export type CourtSettingsLink = {
  id: "support" | "terms" | "privacy";
  group: CourtSettingsGroup;
  label: MessageKey;
  href: string;
};

/** Every section, in menu order. */
const SECTIONS: readonly CourtSettingsSection[] = [
  { id: "profile", group: "account", label: "courtSettings_profile" },
  { id: "courtrooms", group: "account", label: "courtSettings_courtroomsAndRoles" },
  { id: "security", group: "account", label: "courtSettings_signInAndSecurity" },
  { id: "signature", group: "account", label: "courtSettings_digitalSignature" },
  /* Language and email updates: one setting each, so one section (owner, 2026-11-20). */
  { id: "preferences", group: "account", label: "courtSettings_preferences" },
  /* Templates are managed here and in the order screen's window (one list, two doors;
     templates PRD v2.8, SHC-05). Keyboard shortcuts stay a list of their own. */
  { id: "templates", group: "work", label: "courtSettings_templates" },
  { id: "shortcuts", group: "work", label: "courtSettings_shortcuts" },
  /* Whether the outside services the day's work runs on are up (owner, 2026-11-25): work
     tools, not help, so beside Shortcuts. */
  { id: "integrations", group: "work", label: "courtSettings_integrations" },
  /* Its own section, apart from Support (owner, 2026-11-25): the reports you sent, and the
     way to send one. */
  { id: "report", group: "help", label: "courtSettings_reportAProblem" },
];

/** Every menu item that leaves Settings, in menu order: the CMS pages, for every seat. */
export const COURT_SETTINGS_LINKS: readonly CourtSettingsLink[] = [
  { id: "support", group: "help", label: "courtSettings_support", href: "/support" },
  { id: "terms", group: "help", label: "courtSettings_termsOfUse", href: "/terms" },
  { id: "privacy", group: "help", label: "courtSettings_privacyPolicy", href: "/privacy" },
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
  "document-submitter": "courtSettings_roleDocumentSubmitter",
  "dashboard-viewer": "courtSettings_roleDashboardViewer",
  "register-viewer": "courtSettings_roleRegisterViewer",
  "case-viewer": "courtSettings_roleCaseViewer",
  "bulk-rescheduler": "courtSettings_roleBulkRescheduler",
};

/** The part of a court's work a role belongs to, so a long role list reads in groups. */
export type RoleArea =
  | "registrations"
  | "cases"
  | "hearings"
  | "orders"
  | "applications"
  | "process"
  | "a-diary"
  | "dashboard";

const ROLE_AREA: Record<StaffRole, RoleArea> = {
  "account-approver": "registrations",
  "scrutiny-officer": "cases",
  "case-registerer": "cases",
  "hearing-controller": "hearings",
  "next-hearing-setter": "hearings",
  "evidence-marker": "hearings",
  "order-drafter": "orders",
  "order-data-filler": "orders",
  "order-signer": "orders",
  "application-onboarder": "applications",
  "envelope-receiver": "process",
  "process-signer": "process",
  "process-dispatcher": "process",
  "process-reporter": "process",
  "a-diary-editor": "a-diary",
  "a-diary-signer": "a-diary",
  "document-submitter": "cases",
  "case-viewer": "cases",
  "bulk-rescheduler": "hearings",
  "dashboard-viewer": "dashboard",
  "register-viewer": "dashboard",
};

/* The order work moves through a court: a filing is registered, heard, ordered on, then
   its process goes out; the A-Diary closes the day. */
const AREA_ORDER: readonly RoleArea[] = [
  "registrations",
  "cases",
  "hearings",
  "orders",
  "applications",
  "process",
  "a-diary",
  /* Seeing the dashboard and registers is not a step in that order; every seat but the
     Post officer holds it (court-roles §3), so it closes the list. */
  "dashboard",
];

export const ROLE_AREA_LABEL: Record<RoleArea, MessageKey> = {
  registrations: "courtSettings_areaRegistrations",
  cases: "courtSettings_areaCases",
  hearings: "courtSettings_areaHearings",
  orders: "courtSettings_areaOrders",
  applications: "courtSettings_areaApplications",
  process: "courtSettings_areaProcess",
  "a-diary": "courtSettings_areaADiary",
  dashboard: "courtSettings_areaDashboard",
};

export type RolesInArea = { area: RoleArea; roles: StaffRole[] };

/** A login's roles grouped by area, areas in the order work moves; empty areas left out. */
export function rolesByArea(roles: readonly StaffRole[]): RolesInArea[] {
  return AREA_ORDER.map((area) => ({
    area,
    roles: roles.filter((role) => ROLE_AREA[role] === area),
  })).filter((group) => group.roles.length > 0);
}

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

function holdsAny(seat: CourtRole, court: CourtId, roles: readonly StaffRole[]): boolean {
  return rolesOf(seat, court).some((role) => roles.includes(role));
}

/** Whether this seat signs anything, and so has a signature to set up (SGN-05). */
export function seatSigns(seat: CourtRole, court: CourtId): boolean {
  return holdsAny(seat, court, SIGNING_ROLES);
}

/** Whether this seat writes orders and statements, where templates are used. */
export function seatWritesOrders(seat: CourtRole, court: CourtId): boolean {
  return rolesOf(seat, court).includes("order-drafter");
}

/** The sections this seat's Settings shows, in menu order. */
export function courtSettingsSections(
  seat: CourtRole,
  court: CourtId,
): readonly CourtSettingsSection[] {
  return SECTIONS.filter(
    (section) =>
      (section.id !== "signature" || seatSigns(seat, court)) &&
      (section.id !== "templates" || seatWritesOrders(seat, court)),
  );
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
