"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { fill, joinDialog } from "@/lib/join/content";
import { pick, type Locale } from "@/lib/onboarding/content";

/** Rows shown before the rest fold behind "Show N more". */
const SHOWN = 4;

export type TeamMember = {
  key: string;
  name: string;
  /** Why they are here: on All cases, or given access a moment ago. */
  via: "all-cases" | "added";
};

/**
 * Who from the office can already work on the case just joined, under "Add your team"
 * (design critique, Dec 24). One list for everyone, however they got here: it replaces a
 * sentence of names and a green line per send, neither of which held more than a few
 * people. The newest are on top, where the send that added them is seen.
 */
export function CaseTeamList({ people, locale }: { people: TeamMember[]; locale: Locale }) {
  const [all, setAll] = React.useState(false);
  if (!people.length) return null;
  const extra = people.length - SHOWN;
  const visible = all || extra <= 0 ? people : people.slice(0, SHOWN);
  return (
    <section aria-label={pick(joinDialog.teamHeading, locale)} className="flex flex-col gap-1">
      <h3 className="text-body-compact font-semibold">
        {pick(joinDialog.teamHeading, locale)}{" "}
        <span className="font-normal text-muted-foreground tabular-nums">({people.length})</span>
      </h3>
      <ul className="flex flex-col divide-y divide-hairline">
        {visible.map((person) => (
          <li
            key={person.key}
            className="flex items-baseline justify-between gap-4 py-2 text-body-compact"
          >
            <span className="min-w-0 font-medium">{person.name}</span>
            <span className="shrink-0 text-caption text-muted-foreground">
              {pick(
                person.via === "added" ? joinDialog.teamViaAdded : joinDialog.teamViaAllCases,
                locale,
              )}
            </span>
          </li>
        ))}
      </ul>
      {extra > 0 ? (
        <Button
          type="button"
          variant="link"
          className="h-auto self-start p-0"
          aria-expanded={all}
          onClick={() => setAll((current) => !current)}
        >
          {all
            ? pick(joinDialog.teamShowLess, locale)
            : fill(joinDialog.teamShowMore, locale, { count: String(extra) })}
        </Button>
      ) : null}
    </section>
  );
}
