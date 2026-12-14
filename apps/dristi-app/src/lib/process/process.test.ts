import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  actFor,
  canSign,
  reasonsFor,
  defaultPill,
  dispatchGroupOf,
  envelopeCaseFor,
  expiresTonight,
  isSelectable,
  markPublished,
  pileCases,
  pillOf,
  pillRows,
  processesElsewhere,
  processSeatFor,
  processTitle,
  seatActs,
  channelAllowed,
  matchesFilters,
  NO_PROCESS_FILTERS,
  processWorkCount,
  receiveEnvelopes,
  recordReturns,
  returnProblem,
  sendElectronically,
  signGroups,
  signProcesses,
  lastActivityDay,
  sortProcesses,
  statusWord,
  tabCount,
  tabRows,
  visiblePills,
} from "./process";
import { SANDBOX_RETURN_REASONS, seedProcesses } from "./sandbox";
import type { CourtProcess } from "./types";

const TODAY = "2026-11-22";
const line = seedProcesses(TODAY);
const bench = processSeatFor("bench-clerk", "kerala");
const magistrate = processSeatFor("magistrate", "kerala");
const postOfficer = processSeatFor("post-officer", "kerala");
const byId = (id: string, rows: CourtProcess[] = line) => {
  const found = rows.find((process) => process.id === id);
  assert.ok(found, `no row ${id}`);
  return found;
};

describe("the seat", () => {
  it("gives the bench clerk every tab", () => {
    assert.deepEqual(bench.tabs, ["to-sign", "to-send", "returns", "all"]);
  });

  it("gives the Magistrate To sign and All, with warrants only", () => {
    assert.deepEqual(magistrate.tabs, ["to-sign", "all"]);
    const types = new Set(tabRows(line, magistrate, "all").map((process) => process.type));
    assert.deepEqual([...types], ["warrant"]);
    assert.ok(tabRows(line, magistrate, "to-sign").every((p) => p.status === "to-sign"));
  });

  it("gives the Post officer nothing here: its roles cover e-Post only", () => {
    assert.deepEqual(postOfficer.tabs, ["all"]);
    assert.equal(seatActs(postOfficer), false);
    assert.equal(tabRows(line, postOfficer, "all").length, 0);
  });

  it("keeps warrants out of the bench clerk's signing, but not proclamations", () => {
    const ready = pillRows(line, bench, "to-sign", "ready");
    assert.ok(ready.length > 0);
    assert.ok(ready.every((process) => process.type !== "warrant"));
    assert.ok(canSign(bench, { ...byId("p37"), status: "to-sign" }));
  });
});

describe("channels and types", () => {
  it("seeds only channels each type may take (process.md §6.3)", () => {
    const wrong = line.filter((process) => !channelAllowed(process.type, process.channel));
    assert.deepEqual(
      wrong.map((process) => process.id),
      [],
    );
  });

  it("keeps a summons off By hand, and a notice off police channels", () => {
    assert.equal(channelAllowed("summons", "by-hand"), false);
    assert.equal(channelAllowed("notice", "police-icops"), false);
    assert.equal(channelAllowed("custom", "by-hand"), true);
  });

  it("titles a notice by its kind", () => {
    assert.equal(processTitle({ type: "notice", noticeKind: "dca" }), "process_titleDcaNotice");
    assert.equal(processTitle({ type: "warrant" }), "process_typeWarrant");
  });

  it("carries a notice's kind as a field, not a type", () => {
    const notices = line.filter((process) => process.type === "notice");
    assert.ok(notices.length > 0);
    assert.ok(notices.every((process) => process.noticeKind));
  });

  it("names the party to take steps on every process", () => {
    assert.ok(line.every((process) => process.stepsBy.length > 0));
  });

  it("filters closed processes by their outcome", () => {
    const delivered = line.filter((p) =>
      matchesFilters(p, { ...NO_PROCESS_FILTERS, status: "delivered" }),
    );
    assert.ok(delivered.length > 0);
    assert.ok(delivered.every((p) => p.status === "closed" && p.outcome?.delivered));
  });
});

describe("tabs and pills", () => {
  it("splits waiting processes into Envelope due and Fee due", () => {
    const envelope = pillRows(line, bench, "to-sign", "envelope");
    const fee = pillRows(line, bench, "to-sign", "fee");
    assert.ok(envelope.length > 0 && fee.length > 0);
    assert.ok(envelope.every((p) => p.status === "waiting" && p.envelopeDue));
    assert.ok(fee.every((p) => p.status === "waiting" && !p.envelopeDue && p.feeDue));
    /* Owing both, a process sits under Envelope due: the envelope is the court's act. */
    assert.ok(envelope.some((p) => p.feeDue));
  });

  it("offers no act on Fee due: the fee asks nothing of the court", () => {
    assert.equal(actFor("to-sign", "fee"), null);
    assert.equal(actFor("to-sign", "envelope"), "receive");
  });

  it("lets only rows with an envelope due be picked", () => {
    const feeOnly = byId("p7");
    assert.equal(isSelectable(bench, "to-sign", feeOnly), false);
    assert.equal(isSelectable(bench, "to-sign", byId("p1")), true);
  });

  it("sorts signed paper by how it leaves", () => {
    assert.equal(dispatchGroupOf(byId("p30")), "post");
    assert.equal(dispatchGroupOf(byId("p35")), "hand");
    assert.equal(dispatchGroupOf(byId("p37")), "publish");
    assert.equal(dispatchGroupOf(byId("p38")), "send");
    assert.equal(pillOf("to-send", byId("p40")), "errored");
  });

  it("shows only expired processes that were signed, view-only", () => {
    const expired = pillRows(line, bench, "to-send", "expired");
    assert.equal(expired.length, 3);
    assert.ok(expired.every((process) => !isSelectable(bench, "to-send", process)));
  });

  it("keeps SMS returns out of Record returns: the channel reports them", () => {
    const returns = tabRows(line, bench, "returns");
    assert.ok(returns.every((process) => process.channel !== "sms"));
    assert.ok(returns.length > 0);
  });

  it("counts work, not expired rows", () => {
    const toSend = tabRows(line, bench, "to-send");
    assert.equal(tabCount(line, bench, "to-send"), toSend.length - 3);
    assert.equal(tabCount(line, bench, "all"), null);
  });

  it("opens To sign on Envelope due while any are due", () => {
    assert.equal(defaultPill(line, bench, "to-sign"), "envelope");
    assert.equal(defaultPill(line, magistrate, "to-sign"), "ready");
  });

  it("opens To send on the pill with the nearest hearing", () => {
    /* p30 (RPAD) and p35 (By hand) both have hearings tomorrow; paper to post wins. */
    assert.equal(defaultPill(line, bench, "to-send"), "post");
  });

  it("hides empty pills but keeps the chosen one", () => {
    const empty = line.filter((process) => dispatchGroupOf(process) !== "publish");
    assert.ok(!visiblePills(empty, bench, "to-send", "post").includes("publish"));
    assert.ok(visiblePills(empty, bench, "to-send", "publish").includes("publish"));
  });
});

describe("rows", () => {
  it("signs a summons going by RPAD and SMS as one row", () => {
    const groups = signGroups(pillRows(line, bench, "to-sign", "ready"));
    const merged = groups.find((group) => group[0].caseNumber === "eCC/1588/2026");
    assert.deepEqual(
      merged?.map((process) => process.channel),
      ["rpad", "sms"],
    );
  });

  it("expires an unsent process the night before its hearing", () => {
    assert.equal(expiresTonight(byId("p5"), TODAY), true);
    assert.equal(expiresTonight(byId("p51"), TODAY), false, "already sent");
  });

  it("says errored processes in the error tone with their reason", () => {
    const word = statusWord(byId("p40"));
    assert.equal(word.label, "process_statusErrored");
    assert.equal(word.tone, "error");
    assert.equal(word.detail, "process_errorInvalidMobile");
  });

  it("orders a work tab by hearing, soonest first", () => {
    const sorted = sortProcesses(line, "to-sign");
    for (let i = 1; i < sorted.length; i += 1) {
      assert.ok(sorted[i - 1].hearingDate <= sorted[i].hearingDate);
    }
  });

  it("orders All by latest activity, newest first", () => {
    const sorted = sortProcesses(line, "all");
    for (let i = 1; i < sorted.length; i += 1) {
      assert.ok(lastActivityDay(sorted[i - 1]) >= lastActivityDay(sorted[i]));
    }
  });
});

describe("search and the envelope pile", () => {
  it("names where a search's matches went", () => {
    const found = processesElsewhere(line, bench, "to-sign", "envelope", "1588");
    assert.deepEqual(found, [{ kind: "pill", pill: "ready", count: 2 }]);
  });

  it("commits only on an exact case number", () => {
    const pool = pillRows(line, bench, "to-sign", "envelope");
    assert.equal(envelopeCaseFor(pool, "1702/2026"), "eCC/1702/2026");
    assert.equal(envelopeCaseFor(pool, "eCC/1702/2026"), "eCC/1702/2026");
    assert.equal(envelopeCaseFor(pool, "1702"), "eCC/1702/2026");
    assert.equal(envelopeCaseFor(pool, "17"), null);
  });

  it("groups the pile by case", () => {
    const pile = pileCases(line, new Set(["p3", "p12", "p1"]));
    assert.deepEqual(
      pile.map((entry) => [entry.caseNumber, entry.processes.length]),
      [
        ["eCC/1747/2026", 2],
        ["eCC/1702/2026", 1],
      ],
    );
  });
});

describe("acts", () => {
  it("moves a received envelope to To sign, unless the fee is still due", () => {
    const next = receiveEnvelopes(line, new Set(["p1", "p9"]));
    assert.equal(byId("p1", next).status, "to-sign");
    assert.equal(byId("p9", next).status, "waiting");
    assert.equal(byId("p9", next).envelopeDue, false);
  });

  it("signs without sending", () => {
    const next = signProcesses(line, new Set(["p14"]), TODAY);
    assert.equal(byId("p14", next).status, "signed");
    assert.equal(byId("p14", next).sentOn, undefined);
  });

  it("publishes a proclamation as sent and executed", () => {
    const next = markPublished(line, new Set(["p37"]), TODAY, "Rekha S.");
    assert.equal(byId("p37", next).status, "closed");
    assert.equal(byId("p37", next).outcome?.delivered, true);
  });

  it("lands a failed send in Errored, and a good one in Sent", () => {
    const next = sendElectronically(line, new Set(["p38", "p39"]), TODAY, (process) =>
      process.id === "p39" ? "process_errorIcopsNoResponse" : null,
    );
    assert.equal(byId("p38", next).status, "sent");
    assert.equal(byId("p39", next).status, "errored");
  });

  it("records a return with its own day and reason", () => {
    const next = recordReturns(
      line,
      [
        {
          id: "p42",
          delivered: false,
          returnedOn: "2026-11-20",
          reason: "process_reasonDoorLocked",
        },
      ],
      "Rekha S.",
    );
    const outcome = byId("p42", next).outcome;
    assert.equal(byId("p42", next).status, "closed");
    assert.equal(outcome?.on, "2026-11-20");
    assert.equal(outcome?.reason, "process_reasonDoorLocked");
  });

  it("gives a warrant its own reasons", () => {
    assert.equal(
      reasonsFor({ type: "warrant" }, SANDBOX_RETURN_REASONS),
      SANDBOX_RETURN_REASONS.warrant,
    );
    assert.equal(
      reasonsFor({ type: "summons" }, SANDBOX_RETURN_REASONS),
      SANDBOX_RETURN_REASONS.other,
    );
  });

  it("needs a reason for a negative return", () => {
    assert.equal(returnProblem({ delivered: false }), "reason");
    assert.equal(returnProblem({}), "outcome");
    assert.equal(returnProblem({ delivered: true }), null);
  });

  it("counts what waits for the seat's signature and what is signed for it to send (NAV-61)", () => {
    const toSign = line.filter((p) => canSign(bench, p)).length;
    const toSend = line.filter((p) => p.status === "signed").length;
    assert.equal(processWorkCount(line, bench), toSign + toSend);
    assert.equal(
      processWorkCount(line, magistrate),
      line.filter((p) => canSign(magistrate, p)).length,
    );
    /* Envelopes due and returns to record are not counted. */
    const notCounted = line.filter(
      (p) => (p.status === "waiting" && p.envelopeDue) || p.status === "sent",
    );
    assert.equal(processWorkCount(notCounted, bench), 0);
  });

  it("counts nothing for fees or closed rows", () => {
    assert.equal(
      processWorkCount(
        line.filter((p) => p.status === "closed"),
        bench,
      ),
      0,
    );
    const feeOnly = line.filter((p) => p.status === "waiting" && !p.envelopeDue);
    assert.equal(processWorkCount(feeOnly, bench), 0);
  });
});
