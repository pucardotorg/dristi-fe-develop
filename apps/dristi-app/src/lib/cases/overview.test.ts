import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { CASES, FIXTURE_TODAY } from "./fixtures";
import { caseOverviewModel, courtOverviewTasks, withObjectionTasks } from "./overview";
import { resolveApplicationViewer } from "./application-access";
import { applicationsRegister, groupActions } from "./application-record";
import { applicationsFile } from "./applications";
import { findCaseRecord } from "./party-cases";
import { isViewer } from "./viewer";

const NOW = new Date(`${FIXTURE_TODAY}T23:59:59`).getTime();

function caseById(id: string) {
  const record = CASES.find((item) => item.id === id);
  assert.ok(record, id);
  return record;
}

describe("Court tasks on Overview", () => {
  it("come from the open case, not one pair on every case", () => {
    const lists = CASES.map((record) =>
      courtOverviewTasks(record, NOW)
        .map((task) => task.id)
        .join("|"),
    );
    assert.ok(new Set(lists).size > 2);
  });

  it("list review, decide and sign tasks, application tasks with a due date", () => {
    const tasks = courtOverviewTasks(caseById("c-1001"), NOW);
    const titles = new Set(tasks.map((task) => task.title));
    assert.ok(titles.has("caseOverview_reviewApplication"));
    assert.ok(titles.has("caseOverview_decideApplication"));
    assert.ok(titles.has("caseOverview_signTheOrder"));
    for (const task of tasks) {
      if (task.title !== "caseOverview_signTheOrder") assert.ok(task.due, task.id);
    }
  });

  it("are empty on a case with nothing waiting for the court", () => {
    assert.equal(courtOverviewTasks(caseById("c-1003"), NOW).length, 0);
  });
});

describe("File objection tasks on Overview (ALC-12, APP-05)", () => {
  const record = findCaseRecord("c-1001")!;
  const now = Date.parse(`${FIXTURE_TODAY}T09:00:00Z`);
  const viewer = resolveApplicationViewer({
    file: applicationsFile(record),
    profile: "advocate",
    accountName: "Anjali Nair",
    isSignedInAdvocate: isViewer,
    fallbackSide: "complainant",
  })!;
  const { objectionTasks } = applicationsRegister(record, { viewer, today: FIXTURE_TODAY });
  const tasks = withObjectionTasks(
    caseOverviewModel(record, now).tasks,
    objectionTasks,
    record,
    now,
  );

  it("leaves Needs attention to drafts, signing and paying", () => {
    assert.ok(objectionTasks.length > 0, "the demo has one to move");
    const { applications } = applicationsRegister(record, { viewer, today: FIXTURE_TODAY });
    const target = objectionTasks[0].application.id;
    const listed = groupActions(applications).map((entry) => entry.application.id);
    assert.ok(!listed.includes(target), "the application objected to is not in Needs attention");
    assert.ok(
      listed.every((id) => applications.find((item) => item.id === id)?.step),
      "only rows with a step of the viewer's own",
    );
  });

  it("puts each one on Take action, opening the objection form", () => {
    const row = tasks.find((task) => task.id.startsWith("objection-"));
    assert.equal(row?.title, "File objection to production of documents");
    assert.equal(row?.objectTo, objectionTasks[0].application.id);
  });

  it("keeps the card in due-date order", () => {
    const days = tasks.map((task) => task.dueOn ?? "9999-12-31");
    assert.deepEqual(days, [...days].sort());
  });
});

describe("Case updates on Overview use the event catalogue (OVW-09, OVW-19)", () => {
  const CATEGORIES = new Set([
    "Filing",
    "Orders",
    "Applications and documents",
    "Process",
    "Parties",
    "Hearing",
  ]);
  /* Hearings held have no catalogue row yet and keep their own name. */
  const NAMED = [
    /^Case Filed$/,
    /^Cognizance Taken$/,
    /^Order Issued - .+/,
    /^Application - .+ (filed|onboarded|Accepted|Rejected|Dismissed)$/,
    /^Objection against application - .+ filed$/,
    /^Documents Submitted by (Complainant|Accused|Court)$/,
  ];

  it("names every update by a catalogue row and files it under a catalogue category", () => {
    for (const record of CASES) {
      for (const update of caseOverviewModel(record, NOW).updates) {
        assert.ok(CATEGORIES.has(update.category), `${record.id}: ${update.category}`);
        if (update.category === "Hearing") continue;
        assert.ok(
          NAMED.some((pattern) => pattern.test(update.title)),
          `${record.id}: "${update.title}"`,
        );
      }
    }
  });
});
