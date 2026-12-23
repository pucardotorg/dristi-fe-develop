/**
 * DEMO DATA. The full task and case behind a Home to-do, as Take action holds them, so its
 * button opens the same window (owner, 2026-12-23). Only the sandbox (`data/indexeddb.ts`)
 * and tests read this file.
 *
 * Home's demo day carries only what its rows show. What a window also needs (the fee, the
 * case's number and court, what to do) is filled in here. A case Take action already holds,
 * and the advocate can sign in, is that same case; the rest are Home's own.
 */

import type { CourtId } from "@/lib/court/profiles";
import { canComplete } from "@/lib/tasks/permissions";
import { CASES, DEFAULT_USER_ID, PEOPLE } from "@/lib/tasks/sandbox";
import type { Case, Task } from "@/lib/tasks/types";

import type { HomeDay, HomeTask } from "./types";

const COURT = "24×7 ON Court";
const RUPEE = 100;

/** Numbers for the cases only Home names, in the tasks sandbox's own form. */
const HOME_CASE_NUMBER: Record<string, string> = {
  "Anitha Joseph v. Latheef M.": "ST 941/2025",
  "Muralidharan P. v. Sherin Thomas": "ST 326/2025",
  "Kerala Agro Mart v. Biju Varghese": "ST 548/2025",
  "Jaya Textiles v. Noufal A.": "ST 655/2025",
  "Nimmy George v. Saji Kurian": "ST 274/2026",
  "Sree Durga Traders v. Ajmal K.": "ST 163/2026",
  "Aiswarya Agencies v. Deepa Mohan": "ST 478/2025",
  "Malabar Spices v. Rasheed P.": "ST 719/2025",
  "Thomas Kurian v. Bindu Mathew": "ST 392/2025",
};

const FEES: { words: RegExp; head: string; rupees: number }[] = [
  { words: /process|summons/i, head: "Process fee", rupees: 40 },
  { words: /cop(y|ies)/i, head: "Copying fee", rupees: 30 },
  { words: /vakalatnama/i, head: "Vakalatnama fee", rupees: 25 },
  { words: /./, head: "Court fee", rupees: 20 },
];

/**
 * The day as `court` has it, each to-do naming its task. Gujarat has no process fees (owner, 2026-10-14; `tasksForCourt`
 * leaves them out of Take action), so there the row is a copying fee and the day keeps its size.
 */
export function homeDayForCourt(day: HomeDay, court: CourtId): HomeDay {
  return {
    ...day,
    tasks: day.tasks.map((t) => ({
      ...t,
      taskId: `home-${t.id}`,
      ...(court === "gujarat" && /\bprocess fee\b/i.test(t.title)
        ? { title: "Pay the certified copy fee" }
        : {}),
    })),
  };
}

function caseOf(home: HomeTask): Case {
  const held = CASES.find((c) => c.parties === home.caseTitle && canComplete(DEFAULT_USER_ID, c));
  if (held) return held;
  const stNumber = HOME_CASE_NUMBER[home.caseTitle] ?? "";
  return {
    id: `home-${home.caseTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    stNumber,
    cnr: "",
    parties: home.caseTitle,
    court: COURT,
    stage: "Appearance",
    signatories: [DEFAULT_USER_ID],
    advocates: [DEFAULT_USER_ID, "p-dv", "p-sp", "p-ri"],
  };
}

/** "Proof affidavit" waiting for a signature → "Sign the proof affidavit". */
function titleOf(home: HomeTask): string {
  if (home.kind !== "sign" || /^sign\b/i.test(home.title)) return home.title;
  return `Sign the ${home.title.charAt(0).toLowerCase()}${home.title.slice(1)}`;
}

const WHAT_TO_DO: Record<HomeTask["kind"], string> = {
  pay: "Pay the fee.",
  sign: "Read the document and e-sign it.",
  file: "Attach the document and file it with the court.",
  review: "Accept or decline the request.",
  hearing: "Mark it done once it has happened in court.",
};

/** The task and case a Home to-do stands for. */
export function takeActionTaskOf(home: HomeTask): { task: Task; case: Case } {
  const kase = caseOf(home);
  const title = titleOf(home);
  const { waiting } = home;
  const fee = home.kind === "pay" ? FEES.find((f) => f.words.test(home.title)) : undefined;
  const preparedBy =
    waiting?.how === "prepared" ? PEOPLE.find((p) => p.name === waiting.by) : undefined;
  const event = home.kind === "review" && waiting ? `${waiting.by}: ${title.toLowerCase()}` : title;
  return {
    case: kase,
    task: {
      id: home.taskId ?? `home-${home.id}`,
      caseId: kase.id,
      kind: home.kind,
      title,
      why: { event, at: waiting?.since ?? home.createdAt },
      whatToDo: WHAT_TO_DO[home.kind],
      ...(home.kind === "sign"
        ? {
            documentsNeeded: [
              title.replace(/^sign the /i, "").replace(/^./, (c) => c.toUpperCase()),
            ],
          }
        : {}),
      ...(fee ? { amountPaise: fee.rupees * RUPEE, feeHead: fee.head } : {}),
      ...(home.dueOn ? { dueAt: `${home.dueOn}T17:00:00+05:30` } : {}),
      dueKind: home.dueOn ? "court-set" : "none",
      isBlocking: false,
      createdAt: home.createdAt,
      systemObservable: true,
      status: preparedBy ? "ready" : "open",
      ...(preparedBy && waiting ? { prepared: { by: preparedBy.id, at: waiting.since } } : {}),
      ...(home.kind === "review"
        ? {
            review: {
              requestedBy: PEOPLE.find((p) => p.name === waiting?.by)?.id ?? "p-dv",
              of: DEFAULT_USER_ID,
            },
          }
        : {}),
      history: [{ at: home.createdAt, text: `Created — ${event}` }],
    },
  };
}
