"use client";

import * as React from "react";
import { CircleCheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { OthersPopover } from "@/components/join/others-popover";
import { joinDialog } from "@/lib/join/content";
import { pick, type Locale } from "@/lib/onboarding/content";

/** Names a group prints before the rest fold into "N others". */
const NAMED = 2;

export type TeamMember = { key: string; name: string };

/**
 * Who from the office can work on the case just joined, under "Add your team" (design
 * critique, Dec 24). Two named groups, so nobody reads as added by the advocate who was
 * not (owner, Dec 29): the people given access in this window, newest first, and the
 * people who had it already because they are on All cases. Each is one line of names that
 * ends in "4 others", which opens the rest, so the window stays the same height however
 * many people there are (owner, Dec 30).
 */
export function CaseTeamList({
  added,
  allCases,
  locale,
}: {
  added: TeamMember[];
  allCases: TeamMember[];
  locale: Locale;
}) {
  if (!added.length && !allCases.length) return null;
  return (
    <div className="flex flex-col gap-4 pt-2">
      <TeamGroup
        heading={pick(joinDialog.teamAdded, locale)}
        icon={<CircleCheckIcon aria-hidden className="size-4 shrink-0 text-success-ink" />}
        people={added}
      />
      <TeamGroup heading={pick(joinDialog.teamAllCases, locale)} people={allCases} />
    </div>
  );
}

function TeamGroup({
  heading,
  icon,
  people,
}: {
  heading: string;
  icon?: React.ReactNode;
  people: TeamMember[];
}) {
  const t = useTranslations();
  if (!people.length) return null;
  const names = people.map((person) => person.name);
  const others = names.slice(NAMED);
  /* Two names and no more read "A and B"; with others, "A, B and 4 others". */
  const lead = others.length ? names.slice(0, NAMED) : names.slice(0, -1);
  return (
    <section aria-label={heading} className="flex flex-col gap-1">
      <h3 className="flex items-center gap-2 text-body-compact text-muted-foreground">
        {icon}
        {heading}
      </h3>
      <p className="text-body-compact font-medium">
        {lead.length ? `${lead.join(", ")} ${t("caseDetails_and")} ` : null}
        {others.length ? (
          <OthersPopover
            label={
              others.length === 1
                ? t("caseDetails_1Other")
                : t("caseDetails_countOthers", { count: others.length })
            }
            heading={heading}
            names={others}
          />
        ) : (
          names[names.length - 1]
        )}
      </p>
    </section>
  );
}
