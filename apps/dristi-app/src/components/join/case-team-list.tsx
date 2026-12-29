"use client";

import * as React from "react";
import { CircleCheckIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { fill, joinDialog } from "@/lib/join/content";
import { pick, type Locale } from "@/lib/onboarding/content";

/** Rows a group shows before the rest fold behind "Show N more". */
const SHOWN = 5;

export type TeamMember = { key: string; name: string };

/**
 * Who from the office can work on the case just joined, under "Add your team" (design
 * critique, Dec 24). Two named groups, so nobody reads as added by the advocate who was
 * not (owner, Dec 29): the people given access in this window, which grows with every
 * send, newest first, and the people who had it already because they are on All cases.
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
    <div className="flex flex-col gap-6 pt-2">
      <TeamGroup
        heading={pick(joinDialog.teamAdded, locale)}
        icon={<CircleCheckIcon aria-hidden className="size-4 shrink-0 text-success-ink" />}
        people={added}
        locale={locale}
      />
      <TeamGroup
        heading={pick(joinDialog.teamAllCases, locale)}
        note={pick(joinDialog.teamAllCasesNote, locale)}
        people={allCases}
        locale={locale}
      />
    </div>
  );
}

function TeamGroup({
  heading,
  icon,
  note,
  people,
  locale,
}: {
  heading: string;
  icon?: React.ReactNode;
  note?: string;
  people: TeamMember[];
  locale: Locale;
}) {
  const [all, setAll] = React.useState(false);
  if (!people.length) return null;
  const extra = people.length - SHOWN;
  const visible = all || extra <= 0 ? people : people.slice(0, SHOWN);
  return (
    <section aria-label={heading} className="flex flex-col gap-1">
      <h3 className="flex items-center gap-2 text-body-compact font-semibold">
        {icon}
        <span>
          {heading}{" "}
          <span className="font-normal text-muted-foreground tabular-nums">({people.length})</span>
        </span>
      </h3>
      {note ? <p className="text-body-compact text-muted-foreground">{note}</p> : null}
      <ul className="flex flex-col divide-y divide-hairline">
        {visible.map((person) => (
          <li key={person.key} className="py-2 text-body-compact">
            {person.name}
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
