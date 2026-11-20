/**
 * What a citizen account's Settings page holds — which sections, in which groups — for
 * each profile the account can act as.
 *
 * The order follows the Settings design's rounds: who you are, what this account can be,
 * how you sign in and sign, your choices; the advocate's office and filing work; then
 * help. A section more than one profile has is the same section, so they cannot drift
 * apart.
 */

import type { MessageKey } from "@/i18n/messages";

import type { ProblemTopic } from "./types";

export type CitizenSettingsSectionId =
  | "profile"
  | "account-type"
  | "credentials"
  | "profiles"
  | "security"
  | "signature"
  | "preferences"
  | "office"
  | "clerk-office"
  | "filing"
  | "help"
  | "legal";

export type CitizenSettingsGroup = "account" | "work" | "help";

export type CitizenSettingsSection = {
  id: CitizenSettingsSectionId;
  group: CitizenSettingsGroup;
};

export const SECTION_LABEL: Record<CitizenSettingsSectionId, MessageKey> = {
  profile: "settingsSections_profile",
  "account-type": "settingsSections_accountType",
  credentials: "settingsSections_advocateCredentials",
  profiles: "settingsSections_profiles",
  security: "settingsSections_signInAndSecurity",
  signature: "settingsSections_digitalSignature",
  /* Language and updates: one setting each, so one section, as on the court side. */
  preferences: "settingsSections_preferences",
  office: "settingsSections_officeAndAccess",
  "clerk-office": "settingsSections_office",
  filing: "settingsSections_filingDefaults",
  help: "settingsSections_helpAndSupport",
  legal: "settingsSections_legal",
};

export const GROUP_LABEL: Record<CitizenSettingsGroup, MessageKey> = {
  account: "settingsSections_groupAccount",
  work: "settingsSections_groupWork",
  help: "settingsSections_groupHelp",
};

const GROUP_ORDER: readonly CitizenSettingsGroup[] = ["account", "work", "help"];

/** The litigant profile (also the PoA holder, and the accused once they have joined). */
export const LITIGANT_SECTIONS: readonly CitizenSettingsSection[] = [
  { id: "profile", group: "account" },
  { id: "account-type", group: "account" },
  { id: "security", group: "account" },
  { id: "signature", group: "account" },
  { id: "preferences", group: "account" },
  { id: "help", group: "help" },
  { id: "legal", group: "help" },
];

/**
 * The advocate profile: Bar details in place of the ID, the switch back to the litigant
 * profile, and the office and filing work no litigant has.
 */
export const ADVOCATE_SECTIONS: readonly CitizenSettingsSection[] = [
  { id: "profile", group: "account" },
  { id: "credentials", group: "account" },
  { id: "profiles", group: "account" },
  { id: "security", group: "account" },
  { id: "signature", group: "account" },
  { id: "preferences", group: "account" },
  { id: "office", group: "work" },
  { id: "filing", group: "work" },
  { id: "help", group: "help" },
  { id: "legal", group: "help" },
];

/**
 * The clerk, a person of his own who registers like a litigant. No Digital signature: a
 * clerk cannot sign by any method (ROLE-08). No Clerk credentials: they apply only where
 * the state requires clerk approval (REG-25), a setting this build does not hold.
 */
export const CLERK_SECTIONS: readonly CitizenSettingsSection[] = [
  { id: "profile", group: "account" },
  { id: "security", group: "account" },
  { id: "preferences", group: "account" },
  { id: "clerk-office", group: "work" },
  { id: "help", group: "help" },
  { id: "legal", group: "help" },
];

/** The groups these sections fall in, in menu order. */
export function groupsOf(sections: readonly CitizenSettingsSection[]): CitizenSettingsGroup[] {
  return GROUP_ORDER.filter((group) => sections.some((section) => section.group === group));
}

/**
 * The section to open: the one a link asked for when this profile has it, otherwise the
 * first. A litigant's link to Account type followed as an advocate lands on Profile.
 */
export function settingsSectionFor(
  requested: string | undefined,
  sections: readonly CitizenSettingsSection[],
): CitizenSettingsSectionId {
  return (sections.find((section) => section.id === requested) ?? sections[0])?.id ?? "profile";
}

/** What a reported problem is about, as the report form offers it. */
export const PROBLEM_TOPIC_LABEL: Record<ProblemTopic, MessageKey> = {
  "signing-in": "settingsSections_topicSigningIn",
  filing: "settingsSections_topicFiling",
  payments: "settingsSections_topicPayments",
  hearings: "settingsSections_topicHearings",
  documents: "settingsSections_topicDocuments",
  other: "settingsSections_topicOther",
};
