/**
 * DEMO DATA for the advocate's Home. Only the sandbox (`data/indexeddb.ts`) and tests read
 * this file; screens get it through the repository (`use-home-dashboard.ts`).
 *
 * One demo day, dated relative to today in working days, so it reads the same on any day it
 * is opened. Shaped on fields main's advocate screens already show: `Task.dueAt`,
 * `isBlocking` + `hearingAt`, `prepared.by/at`, `review`, `completion.at`, `createdAt`;
 * `CaseRecord.bookmarked`; the cause list's item numbers. Three fields it uses are not on
 * main yet and are open with the backend: a task's expiry date, its completion history
 * (reopen) and the court holiday calendar.
 */

import { HOME_CALENDAR, workingDaysFrom } from "./home-dashboard";
import {
  addDays,
  dayOf,
  isWorkingDay,
  mondayOf,
  nextWorkingDay,
  type DayKey,
} from "./prepared-ahead";
import type { CourtHearings, HomeDay, HomeTask, TaskKind } from "./types";

/** An instant at a court-time hour on a day. */
export const at = (day: DayKey, hour = 11, minute = 0) =>
  `${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+05:30`;

/**
 * The demo clock: 11:20 am court time, so courts are sitting and the morning's work is open.
 * On a Sunday or holiday the demo opens on the next court day, so it always shows a sitting day.
 */
export function demoNow(): number {
  let today = dayOf(new Date().toISOString());
  if (!isWorkingDay(HOME_CALENDAR, today)) today = nextWorkingDay(HOME_CALENDAR, today);
  return new Date(at(today, 11, 20)).getTime();
}

/* ── The demo day ─────────────────────────────────────────────────────── */

export function homeDay(now: number = demoNow()): HomeDay {
  const cal = HOME_CALENDAR;
  const today = dayOf(new Date(now).toISOString());
  const w = (n: number) => workingDaysFrom(cal, today, n);
  const done = (day: DayKey, hour = 16) => [{ at: at(day, hour), type: "completed" as const }];
  /** Days of last week from its Monday (k = 0), and of the week before (negative k). */
  const lastMonday = addDays(mondayOf(today), -7);
  const L = (k: number) => addDays(lastMonday, k);

  const C = {
    fathima: "Fathima Beevi v. Anil Kumar K.",
    anitha: "Anitha Joseph v. Latheef M.",
    murali: "Muralidharan P. v. Sherin Thomas",
    kerala: "Kerala Agro Mart v. Biju Varghese",
    lakshmi: "Lakshmi Menon v. P. J. Thomas",
    jaya: "Jaya Textiles v. Noufal A.",
    nimmy: "Nimmy George v. Saji Kurian",
    durga: "Sree Durga Traders v. Ajmal K.",
    aiswarya: "Aiswarya Agencies v. Deepa Mohan",
    malabar: "Malabar Spices v. Rasheed P.",
    thomas: "Thomas Kurian v. Bindu Mathew",
  };

  const t = (
    id: string,
    kind: TaskKind,
    verb: string,
    title: string,
    caseTitle: string,
    over: Partial<HomeTask>,
  ): HomeTask => ({
    id,
    kind,
    verb,
    title,
    caseTitle,
    createdAt: at(w(-16), 10),
    ...over,
  });

  const tasks: HomeTask[] = [
    /* ② Overdue: due two working days ago, still open, so it has been carried since. */
    t("copy-fee", "pay", "Pay", "Pay the copying fee", C.kerala, { dueOn: w(-2) }),

    /* ② Due today. Two of them hold up a matter listed today. */
    t("process-fee", "pay", "Pay", "Pay the process fee", C.fathima, {
      dueOn: today,
      bookmarked: true,
      blocks: { item: 14, court: "24×7 ON Court" },
    }),
    t("bail-sign", "sign", "Sign", "Sign the bail application", C.anitha, {
      dueOn: today,
      blocks: { item: 3, court: "CJM Court" },
    }),
    t("reply", "file", "File", "File the reply to the objection", C.murali, { dueOn: today }),

    /* ② Due tomorrow (the next working day). */
    t("affidavit", "file", "File", "File the proof affidavit", C.lakshmi, { dueOn: w(1) }),
    t("court-fee", "pay", "Pay", "Pay the court fee", C.jaya, { dueOn: w(1) }),
    t("witness-list", "file", "File", "File the witness list", C.malabar, {
      dueOn: w(1),
      createdAt: at(w(-3), 12),
    }),

    /* Done today, a day ahead: today's column shows it as done ahead. */
    t("summons-fee", "pay", "Pay", "Pay the summons fee", C.thomas, {
      dueOn: w(1),
      completions: done(today, 10),
    }),

    /* ③ Waiting on you: someone prepared it or asked. Not due by tomorrow. */
    t("removal", "review", "Respond", "Request to remove you from the case", C.nimmy, {
      bookmarked: true,
      createdAt: at(w(-5), 15),
      waiting: { by: "Deepa Varghese", how: "raised", since: at(addDays(today, -5), 15) },
    }),
    t("vakalat", "sign", "Sign", "Vakalatnama", C.durga, {
      bookmarked: true,
      dueOn: w(4),
      createdAt: at(addDays(today, -1), 17),
      waiting: { by: "S. Prakash", how: "prepared", since: at(addDays(today, -1), 17) },
    }),
    t("affidavit-sign", "sign", "Sign", "Proof affidavit", C.aiswarya, {
      dueOn: w(5),
      createdAt: at(addDays(today, -3), 12),
      waiting: { by: "Rahul Iyer", how: "prepared", since: at(addDays(today, -3), 12) },
    }),
    t("copy-app", "sign", "Sign", "Application for certified copy", C.kerala, {
      createdAt: at(today, 9, 40),
      waiting: { by: "Rahul Iyer", how: "prepared", since: at(today, 9, 40) },
    }),
    t("memo-sign", "sign", "Sign", "Memo of appearance", C.jaya, {
      dueOn: w(6),
      createdAt: at(addDays(today, -2), 11),
      waiting: { by: "S. Prakash", how: "prepared", since: at(addDays(today, -2), 11) },
    }),
    t("adj-review", "review", "Respond", "Request to share the case file", C.malabar, {
      dueOn: w(7),
      createdAt: at(addDays(today, -4), 10),
      waiting: { by: "Arun Thomas", how: "raised", since: at(addDays(today, -4), 10) },
    }),

    /* Coming up, nobody waiting: counted in ⑤ only. */
    t("cert-fee", "pay", "Pay", "Pay the certified copy fee", C.durga, { dueOn: w(2) }),
    t("written-args", "file", "File", "File written arguments", C.anitha, { dueOn: w(2) }),
    t("vak-fee", "pay", "Pay", "Pay the vakalatnama fee", C.aiswarya, { dueOn: w(3) }),
    t("doc-list", "file", "File", "File the list of documents", C.thomas, { dueOn: w(5) }),

    /* History, dated from last week's Monday so both scored weeks are full on any weekday.
       The week before last was rough; last week, steadier. */
    t("h1", "pay", "Pay", "Pay the process fee", C.durga, {
      dueOn: L(-5),
      completions: done(L(-6)),
    }),
    t("h2", "file", "File", "File the vakalatnama", C.nimmy, {
      dueOn: L(-5),
      completions: done(L(-5)),
    }),
    t("h3", "pay", "Pay", "Pay the court fee", C.malabar, {
      dueOn: L(-4),
      completions: done(L(-2)),
    }),
    t("h4", "sign", "Sign", "Sign the complaint", C.thomas, {
      dueOn: L(-4),
      completions: done(L(-4)),
    }),
    t("h5", "file", "File", "File the reply", C.jaya, { dueOn: L(-3), expiresOn: L(0) }),
    t("h6", "pay", "Pay", "Pay the summons fee", C.anitha, {
      dueOn: L(-2),
      completions: done(L(-3)),
    }),
    t("h7", "file", "File", "File the memo", C.murali, { dueOn: L(-2), completions: done(L(-2)) }),
    t("h8", "hearing", "Mark done", "Be present for the plea", C.lakshmi, {
      dueOn: L(0),
      inCourt: true,
      completions: done(L(0), 12),
    }),
    t("h9", "pay", "Pay", "Pay the process fee", C.aiswarya, {
      dueOn: L(0),
      completions: done(L(-2)),
    }),
    t("h10", "sign", "Sign", "Sign the bail bond", C.fathima, {
      dueOn: L(1),
      completions: done(L(0)),
    }),
    t("h11", "file", "File", "File the witness list", C.durga, {
      dueOn: L(1),
      completions: done(L(0)),
    }),
    t("h12", "pay", "Pay", "Pay the copying fee", C.nimmy, {
      dueOn: L(2),
      completions: done(L(1)),
    }),
    t("h13", "file", "File", "File the proof affidavit", C.thomas, {
      dueOn: L(2),
      completions: done(L(0)),
    }),
    t("h14", "file", "File", "File the counter statement", C.malabar, {
      dueOn: L(3),
      createdAt: at(L(3), 9),
      completions: done(L(3)),
    }),
    t("h15", "sign", "Sign", "Sign the vakalatnama", C.jaya, {
      dueOn: L(3),
      completions: done(L(2)),
    }),
    t("h16", "pay", "Pay", "Pay the court fee", C.anitha, { dueOn: L(4), completions: done(L(3)) }),
    t("h17", "file", "File", "File the reply", C.lakshmi, { dueOn: L(5), completions: done(L(4)) }),
    t("h18", "pay", "Pay", "Pay the process fee", C.murali, {
      dueOn: L(5),
      completions: done(L(5)),
    }),
  ];

  const hearings: HomeDay["hearings"] = {};
  const listed = [8, 6, 4, 7, 3, 5, 2];
  const marked = [2, 0, 1, 0, 0, 1, 0];
  for (let i = 0; i < listed.length; i++)
    hearings[w(i)] = { count: listed[i], bookmarked: marked[i] };

  return { today, now, tasks, hearings };
}

/** DEMO: copies today's own tasks into a heavy day: 8 overdue, 7 due today, 5 due tomorrow, 16 waiting. */
export function busyDay(day: HomeDay): HomeDay {
  const template = day.tasks.filter((t) => t.dueOn && !t.waiting && !t.completions?.length);
  const tomorrow = nextWorkingDay(HOME_CALENDAR, day.today);
  const plan: [string, number][] = [
    ...Array.from({ length: 7 }, (_, i): [string, number] => [addDays(day.today, -(i + 1)), i]),
    ...Array.from({ length: 4 }, (_, i): [string, number] => [day.today, i + 7]),
    ...Array.from({ length: 3 }, (_, i): [string, number] => [tomorrow, i + 11]),
  ];
  const extra = plan.map(([dueOn, i]) => {
    const t = template[i % template.length];
    return { ...t, id: `${t.id}-busy-${i}`, dueOn, blocks: undefined };
  });
  /* And 10 more waiting on you, a day to six weeks old, so its "Show N more" shows too. */
  const waitingTemplate = day.tasks.filter((t) => t.waiting);
  const waiting = Array.from({ length: 10 }, (_, i) => {
    const t = waitingTemplate[i % waitingTemplate.length];
    const since = `${addDays(day.today, -[2, 6, 9, 12, 15, 21, 28, 33, 40, 45][i])}${t.waiting!.since.slice(10)}`;
    return {
      ...t,
      id: `${t.id}-busy-w${i}`,
      bookmarked: false,
      createdAt: since,
      waiting: { ...t.waiting!, since },
    };
  });
  return { ...day, tasks: [...day.tasks, ...extra, ...waiting] };
}

/* ── Your hearings today ──────────────────────────────────────────────── */

/** Demo day: 9 courts, so the card shows 3 and keeps 6 behind "Show more courts". */
export const DEMO_COURTS: CourtHearings[] = [
  /* A crowded list with your items spread out: folding has to tighten to fit. */
  /* Owner, 2026-11-19: courts where your item is the one being heard: Sessions ready, ACJM with tasks pending. */
  {
    court: "Sessions Court",
    now: 30,
    last: 70,
    mine: [{ item: 30 }, { item: 32 }, { item: 44, pending: 2 }, { item: 57, bookmarked: true }],
  },
  {
    court: "24×7 ON Court",
    now: 20,
    last: 50,
    mine: [
      { item: 23, bookmarked: true },
      { item: 24 },
      { item: 25, bookmarked: true },
      { item: 31 },
    ],
  },
  {
    court: "CJM Court",
    now: 20,
    last: 50,
    mine: [
      { item: 22, bookmarked: true, pending: 1 },
      { item: 27, bookmarked: true },
    ],
  },
  {
    court: "ACJM Court",
    now: 17,
    last: 50,
    mine: [{ item: 17, pending: 2 }, { item: 19, bookmarked: true, pending: 2 }, { item: 20 }],
  },
  {
    court: "Additional Chief Judicial Magistrate Court No. 2",
    now: 0,
    last: 25,
    mine: [{ item: 7, bookmarked: true }],
  },
  { court: "Family Court", now: 4, last: 22, mine: [{ item: 16, pending: 1 }] },
  /* Lead designer (2026-11-19): a 9-item list is unrealistic; 20 is a normal day. */
  { court: "Motor Accidents Tribunal", now: 3, last: 20, mine: [{ item: 6 }] },
  /* Owner, 2026-11-19: all your items heard while the court sits → "Done" tag. */
  { court: "JFCM Court", now: 35, last: 40, mine: [{ item: 12 }] },
  /* Owner, 2026-11-19: a court that has finished → full line, "Finished" tag, sorted last. */
  {
    court: "Additional Sessions Court",
    now: 28,
    last: 28,
    mine: [
      { item: 3 },
      { item: 9, bookmarked: true },
      { item: 14 },
      { item: 20, bookmarked: true },
      { item: 25 },
    ],
    finished: true,
  },
];

/**
 * Demo next working day: nothing has sat yet, so every court is "not started" (now 0).
 * Different lists from today's, as a real next day would be.
 */
export const DEMO_NEXT_COURTS: CourtHearings[] = [
  { court: "Sessions Court", now: 0, last: 64, mine: [{ item: 12 }, { item: 40, pending: 1 }] },
  {
    court: "24×7 ON Court",
    now: 0,
    last: 45,
    mine: [{ item: 5, bookmarked: true }, { item: 6 }, { item: 21 }],
  },
  {
    court: "CJM Court",
    now: 0,
    last: 48,
    mine: [
      { item: 8, pending: 2 },
      { item: 33, bookmarked: true },
    ],
  },
  { court: "ACJM Court", now: 0, last: 40, mine: [{ item: 14, bookmarked: true, pending: 1 }] },
  { court: "Family Court", now: 0, last: 24, mine: [{ item: 3 }] },
];

/* ── Recent cases ─────────────────────────────────────────────────────── */

/**
 * DEMO DATA. Cases you joined rather than filed, with the day you joined. The case records have no
 * such fact today; in production the backend must say, per advocate and case, whether they filed
 * it or joined it and when they joined (owner, 2026-11-19). Every other running case counts as
 * filed by you, as the Filings page's Registered tab already treats them.
 */
export const DEMO_JOINED: Record<string, string> = {
  "c-1004": "2026-11-17",
  "c-1009": "2026-11-12",
  "c-1012": "2026-11-05",
};
