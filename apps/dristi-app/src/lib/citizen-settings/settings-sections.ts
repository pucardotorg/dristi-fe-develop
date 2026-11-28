/**
 * What a citizen account's Settings page holds — which sections, in which groups — for
 * each profile the account can act as.
 *
 * The order follows the Settings design's rounds: who you are, what this account can be,
 * how you sign in and sign, your choices; the advocate's office and filing work; then
 * help. A section more than one profile has is the same section, so they cannot drift
 * apart.
 *
 * What only opens another page is a menu link, not a section: the menu marks it with an
 * arrow, so a click that leaves Settings is never mistaken for one that fills the centre
 * (design review, 2026-11-20).
 */

import type { MessageKey } from "@/i18n/messages";

import type { ProblemTopic } from "./types";

export type CitizenSettingsSectionId =
  | "profile"
  | "account-type"
  | "security"
  | "signature"
  | "preferences"
  | "clerk-office"
  | "report"
  | "integrations"
  | "templates";

export type CitizenSettingsGroup = "account" | "work" | "help";

export type CitizenSettingsSection = {
  id: CitizenSettingsSectionId;
  group: CitizenSettingsGroup;
};

export type CitizenSettingsLinkId = "office" | "support" | "terms" | "privacy";

export type CitizenSettingsLink = {
  id: CitizenSettingsLinkId;
  group: CitizenSettingsGroup;
  href: string;
};

export const SECTION_LABEL: Record<CitizenSettingsSectionId, MessageKey> = {
  profile: "settingsSections_profile",
  "account-type": "settingsSections_accountType",
  security: "settingsSections_signInAndSecurity",
  signature: "settingsSections_digitalSignature",
  /* Language and updates: one setting each, so one section, as on the court side. */
  preferences: "settingsSections_preferences",
  "clerk-office": "settingsSections_office",
  report: "settingsSections_reportAProblem",
  integrations: "settingsSections_integrations",
  templates: "settingsSections_templatesAndShortcuts",
};

export const LINK_LABEL: Record<CitizenSettingsLinkId, MessageKey> = {
  office: "settingsSections_officeAndAccess",
  support: "settingsSections_support",
  terms: "settingsSections_termsOfUse",
  privacy: "settingsSections_privacyPolicy",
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
  { id: "report", group: "help" },
];

/**
 * The litigant's sections for this account. Account type is where a litigant asks for an
 * advocate profile; once the account holds one, the profile picker at the top of the
 * menu switches between the two, so the section goes (owner, 2026-11-25).
 */
export function litigantSections(hasAdvocateProfile: boolean): readonly CitizenSettingsSection[] {
  return hasAdvocateProfile
    ? LITIGANT_SECTIONS.filter((section) => section.id !== "account-type")
    : LITIGANT_SECTIONS;
}

/** The CMS pages every profile reaches from its Help group: Support, then the legal ones. */
const HELP_LINKS: readonly CitizenSettingsLink[] = [
  { id: "support", group: "help", href: "/support" },
  { id: "terms", group: "help", href: "/terms" },
  { id: "privacy", group: "help", href: "/privacy" },
];

export const LITIGANT_LINKS: readonly CitizenSettingsLink[] = HELP_LINKS;

/**
 * The advocate profile: Bar details on Profile itself (they change with the name, by one
 * request), and the work no litigant has. No Profiles section: switching to the litigant
 * profile stays in the rail's account menu, where it is in reach from every screen
 * (design review, 2026-11-20).
 */
export const ADVOCATE_SECTIONS: readonly CitizenSettingsSection[] = [
  { id: "profile", group: "account" },
  { id: "security", group: "account" },
  { id: "signature", group: "account" },
  { id: "preferences", group: "account" },
  { id: "report", group: "help" },
  /* Whether the outside services filing runs on are up (owner, 2026-11-25; Anshumanth:
     advocates too): work tools, not help. */
  { id: "integrations", group: "work" },
  /* One list of saved text, edited here and nowhere else, so Settings is its only front end
     (owner, 2026-11-28; fix list A8). The filing box links here. */
  { id: "templates", group: "work" },
];

/**
 * The advocate's office lives on its own page (OFC-10), so Settings links there without a
 * count: a count would need an API of its own (design review, 2026-11-20).
 */
/** Where the filing side sends someone to edit templates: the Settings section. */
export const TEMPLATES_SETTINGS_HREF = "/settings?section=templates";

export const ADVOCATE_LINKS: readonly CitizenSettingsLink[] = [
  { id: "office", group: "work", href: "/people" },
  ...HELP_LINKS,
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
  /* The clerk drafts filings too, and starts their additional details from these. */
  { id: "templates", group: "work" },
  { id: "report", group: "help" },
];

export const CLERK_LINKS: readonly CitizenSettingsLink[] = HELP_LINKS;

/** The groups these sections and links fall in, in menu order. */
export function groupsOf(
  sections: readonly CitizenSettingsSection[],
  links: readonly CitizenSettingsLink[] = [],
): CitizenSettingsGroup[] {
  return GROUP_ORDER.filter((group) =>
    [...sections, ...links].some((entry) => entry.group === group),
  );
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
