import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  COURT_CASES_PAGE,
  COURT_DASHBOARD,
  COURT_NAV_GROUPS,
  COURT_NAV_LINKS,
  courtHasNavRow,
  courtNavClubbed,
  courtNavGroupsForCourt,
  courtNavGroupsForSeat,
  courtNavGroupsShown,
  courtNavItemsForSeat,
  courtNavItemsShown,
  courtNavClubbedTotal,
  courtNavKeptApart,
  courtNavRowsFor,
  courtTrail as courtTrailKeys,
  courtWaitingGroups,
  isCourtNavActive,
  isCourtNavCombinedActive,
  isCourtNavCombinedRow,
  isCourtNavItemActive,
  navRowDecidedByBackend,
  seatHasConfigurations,
  seatHasNavRow,
  seatHasRegistersTab,
} from "./navigation";
import { REGISTERS_PAGE } from "./registers";
import { seatsIn } from "./seat-roles";
import { FLAGS_OFF, resolveFlags, type Flags } from "../flags/resolve";
import type { CourtRole } from "./content";
import type { CourtId } from "../court/profiles";
import { translateMessage } from "@/i18n/messages";
import { IS_SANDBOX } from "@/lib/data/source";
import { REGISTRATION_ACTIONS, SCRUTINY_ACTIONS } from "@/lib/court-roles/actions";

/** A message key read back as its English, so expectations read the way the screen does. */
const inEnglish = (text: string) => translateMessage("en", text);

/** The trail with its labels read back as English, the way the breadcrumb shows them. */
const courtTrail = (...args: Parameters<typeof courtTrailKeys>) =>
  courtTrailKeys(...args).map((crumb) => ({ ...crumb, label: inEnglish(crumb.label) }));

/**
 * Two contracts, set a day apart.
 *
 * 2026-09-11: **every trail ends with the current page**, as a step with no href, which
 * the bar renders through the DS `BreadcrumbPage` slot. Until then the page was
 * deliberately never a step.
 *
 * 2026-09-14: **no trail has a root**. `Court home` was a placeholder screen nothing
 * linked to; the rail is what gets you anywhere, so the trail says where you are and
 * lets you climb one step, and nothing more. The argument is in `courtTrail`'s own
 * comment.
 */
describe("courtTrail", () => {
  it("is empty on the dashboard — nothing nests under it", () => {
    assert.deepEqual(courtTrail(COURT_DASHBOARD.href), []);
  });

  it("on a queue, is the section and the queue — no root", () => {
    /* Two steps: the section as context, and the page. The section carries no href
       because it is a disclosure in the rail — there is no page called "Sign" — and the
       queue carries none because it is where the reader already is. */
    assert.deepEqual(courtTrail("/employee/hearings"), [
      { label: "Hearings" },
      { label: "Today’s hearings" },
    ]);
    assert.deepEqual(courtTrail("/employee/sign-process"), [
      { label: "Process and signing" },
      { label: "Process management" },
    ]);
    assert.deepEqual(courtTrail("/employee/scrutiny"), [
      { label: "Actions" },
      { label: "Scrutinise submitted cases" },
    ]);
  });

  it("on a listing, ends with the case number and makes Hearings a way back", () => {
    /* The record's identifier, never its cause title: the title is this page's own `h1`,
       and a crumb repeating it would say the loudest thing on the screen in the quietest
       type. The order composer is the same view of the same listing, so it reads the
       same — the composer is not a second record. */
    const trail = [
      { label: "Hearings", href: "/employee/hearings" },
      { label: "Today’s hearings", href: "/employee/hearings" },
      /* The record crumb carries `mono`: its label *is* a number, so the bar gives it
         the identifier face the record wears on the page below. */
      { label: "ST/241/2026", mono: true },
    ];
    assert.deepEqual(courtTrail("/employee/hearings/h-241"), trail);
  });

  it("on an order, goes one step past its record and makes the record the way back", () => {
    /* Owner, 2026-10-15: the order is a page of its own under the record, so the trail
       says so — `ST/241/2026 › Order` — and the record's crumb returns to it. Only where
       the record's own route is a page: a listing and a complaint both are. */
    assert.deepEqual(courtTrail("/employee/hearings/h-241/order"), [
      { label: "Hearings", href: "/employee/hearings" },
      { label: "Today’s hearings", href: "/employee/hearings" },
      { label: "ST/241/2026", mono: true, href: "/employee/hearings/h-241" },
      { label: "Order" },
    ]);
    const cognizance = courtTrail("/employee/cognizance/c-2041/order");
    assert.deepEqual(
      cognizance.slice(-2).map((crumb) => crumb.href),
      ["/employee/cognizance/c-2041", undefined],
    );
    assert.equal(cognizance.at(-1)?.label, "Order");
    assert.equal(cognizance.at(-2)?.mono, true);
  });

  it("on a complaint's file, ends with the complaint's number", () => {
    assert.deepEqual(courtTrail("/employee/register-cases/r-1840"), [
      { label: "Actions", href: "/employee/register-cases" },
      { label: "Register cases", href: "/employee/register-cases" },
      { label: "KL-001840-2025", mono: true },
    ]);
  });

  it("ends at the case number whether or not the full file is open", () => {
    /* **The complaint has one view again** (brief D25, 2026-09-11 late). It had two for a
       day — the glance at `/<id>` and the whole file at `/<id>/file` — and the trail grew
       a leaf to say which one a magistrate was on. The file is now a disclosure of the
       complaint's own route with its state in the query, so there is nothing for a leaf
       to name and the trail ends at the identifier again. A query never reaches the
       trail, which is the point: the crumb says which record, not which part of it is
       unfolded. */
    const trail = [
      { label: "Actions", href: "/employee/register-cases" },
      { label: "Register cases", href: "/employee/register-cases" },
      { label: "KL-001840-2025", mono: true },
    ];
    assert.deepEqual(courtTrail("/employee/register-cases/r-1840"), trail);
    assert.deepEqual(courtTrail("/employee/register-cases/r-1840/"), trail);
  });

  it("keeps the rail on Register cases while the complaint is open", () => {
    /* The row a nested route lights up is the queue the record came from. */
    assert.ok(isCourtNavActive("/employee/register-cases/r-1840", "/employee/register-cases"));
  });

  it("on an application, ends at its number once the browser can name it", () => {
    /* The applications store lives in this browser, so the server and the first client
       paint stop at the queue; the number arrives with the resolver after hydration. */
    const path = "/employee/applications/app-sample-1";
    const queue = [
      { label: "Actions", href: "/employee/applications" },
      { label: "Review Applications", href: "/employee/applications" },
    ];
    assert.deepEqual(courtTrail(path), queue);
    assert.deepEqual(
      courtTrail(path, (q, id) =>
        q === "/employee/applications" && id === "app-sample-1" ? "AP/12/2026" : undefined,
      ),
      [...queue, { label: "AP/12/2026", mono: true }],
    );
    /* Not found: still the queue's two steps, never an invented label. */
    assert.deepEqual(
      courtTrail(path, () => undefined),
      queue,
    );
    /* The order on it: one step past the number, which goes back to the workstation —
       and the way back lands on the list it was being worked in (owner, 2026-10-15). */
    const named = (q: string, id: string) =>
      q === "/employee/applications" && id === "app-sample-1" ? "AP/12/2026" : undefined;
    assert.deepEqual(courtTrail(`${path}/order`, named, "decision=accept&view=decide"), [
      { label: "Actions", href: "/employee/applications?view=decide" },
      { label: "Review Applications", href: "/employee/applications?view=decide" },
      {
        label: "AP/12/2026",
        mono: true,
        href: "/employee/applications/app-sample-1?view=decide",
      },
      { label: "Order" },
    ]);
    assert.deepEqual(courtTrail(path, named, "view=onboard"), [
      { label: "Actions", href: "/employee/applications?view=onboard" },
      { label: "Review Applications", href: "/employee/applications?view=onboard" },
      { label: "AP/12/2026", mono: true },
    ]);
    assert.ok(isCourtNavActive(path, "/employee/applications"));
    assert.ok(isCourtNavActive(`${path}/order`, "/employee/applications"));
    assert.ok(!isCourtNavActive("/employee/applications/a/b", "/employee/applications"));
  });

  it("gives an unknown complaint only the queue's trail, no complaint crumb", () => {
    /* The record is read from the backend on the client, so the route stays nested
       whether or not the id can be named yet; with no name, the trail stops at the queue. */
    assert.deepEqual(courtTrail("/employee/register-cases/r-nope"), [
      { label: "Actions", href: "/employee/register-cases" },
      { label: "Register cases", href: "/employee/register-cases" },
    ]);
  });

  it("on a scrutiny workbench, ends with the filing number it decoded", () => {
    /* A filing number carries slashes, so the segment arrives percent-encoded and the
       crumb has to be the decoded form the queue holds — not the escape sequence. */
    assert.deepEqual(courtTrail(`/employee/scrutiny/${encodeURIComponent("F/AHM/2026/00341")}`), [
      { label: "Actions", href: "/employee/scrutiny" },
      { label: "Scrutinise submitted cases", href: "/employee/scrutiny" },
      { label: "F/AHM/2026/00341", mono: true },
    ]);
  });

  it("does not name a complaint it cannot identify", () => {
    /* A stale link names no record, so the trail goes as far as the queue and stops —
       rather than naming a record it cannot identify. The screen behind it says the
       same thing in its own words. */
    assert.deepEqual(courtTrail("/employee/register-cases/r-nope"), [
      { label: "Actions", href: "/employee/register-cases" },
      { label: "Register cases", href: "/employee/register-cases" },
    ]);
  });

  it("does not treat a hearings sibling as a nested listing", () => {
    /* Schedule hearing and Bulk reschedule are rows of their own under Hearings
       (`NAV-69`, `NAV-67`), not listings under today's list. */
    assert.deepEqual(courtTrail("/employee/hearings/schedule"), [
      { label: "Hearings" },
      { label: "Schedule hearing" },
    ]);
    assert.deepEqual(courtTrail("/employee/hearings/bulk-reschedule"), [
      { label: "Hearings" },
      { label: "Bulk reschedule hearings" },
    ]);
  });

  it("still offers the way home on a route the rail does not know", () => {
    assert.deepEqual(courtTrail("/employee/not-a-queue"), []);
  });

  it("gives every trail it can name a last step that goes nowhere", () => {
    /* The rule itself, rather than one route's spelling of it: on any route this file
       can identify, the step the reader is standing on is not a link. The two
       exceptions are stated above and are both "there is no current step to give" — the
       court home, which has no trail at all, and a route the rail does not know, where
       naming the page would mean inventing a label. */
    for (const path of [
      "/employee/hearings",
      "/employee/hearings/schedule",
      "/employee/register-cases",
      /* One entry, not two: the complaint's file is a query and `courtTrail` reads a
         pathname, which is why the leaf could go (brief D25). */
      "/employee/register-cases/r-1840",
      "/employee/hearings/h-241/order",
      `/employee/scrutiny/${encodeURIComponent("F/AHM/2026/00341")}`,
    ]) {
      const trail = courtTrail(path);
      assert.ok(trail.length > 1, path);
      assert.equal(trail.at(-1)?.href, undefined, path);
    }
  });
});

describe("the court's standalone rows", () => {
  /* Dashboard and Registers is one row (`NAV-51`); Configurations is in the profile menu. */
  it("are the dashboard and all cases, both internal, built and uncounted", () => {
    assert.deepEqual(
      COURT_NAV_LINKS.map((row) => row.href),
      [COURT_DASHBOARD.href, COURT_CASES_PAGE.href],
    );
    for (const row of COURT_NAV_LINKS) {
      assert.ok(row.href, `${row.id} still goes nowhere`);
      assert.equal(row.external, undefined, `${row.id} still leaves the app`);
      assert.equal(row.count, undefined, `${row.id} carries a count`);
    }
  });

  it("carry no trail on their own pages", () => {
    assert.deepEqual(courtTrail("/employee/configurations"), []);
    assert.deepEqual(courtTrail(COURT_DASHBOARD.href), []);
    assert.deepEqual(courtTrail(COURT_CASES_PAGE.href), []);
    assert.deepEqual(courtTrail(REGISTERS_PAGE.href), []);
  });
});

describe("the Dashboard's Registers tab", () => {
  const dashboard = COURT_NAV_LINKS.find((row) => row.id === "dashboard");

  it("keeps the Dashboard row lit on the tab and on every register under it", () => {
    assert.ok(dashboard);
    assert.ok(isCourtNavItemActive(COURT_DASHBOARD.href, dashboard));
    assert.ok(isCourtNavItemActive(REGISTERS_PAGE.href, dashboard));
    assert.ok(isCourtNavItemActive("/employee/registers/statements", dashboard));
    assert.ok(!isCourtNavItemActive("/employee/register-cases", dashboard));
    assert.ok(!isCourtNavItemActive("/employee/registers-old", dashboard));
  });

  it("gives a register a trail back to the index, ending at its number", () => {
    assert.deepEqual(courtTrail("/employee/registers/statements"), [
      { label: "Registers", href: REGISTERS_PAGE.href },
      { label: "Register 3" },
    ]);
    assert.deepEqual(courtTrail("/employee/registers/batta-orders/"), [
      { label: "Registers", href: REGISTERS_PAGE.href },
      { label: "Register 18" },
    ]);
    assert.deepEqual(courtTrail("/employee/registers/nope"), []);
  });

  it("is offered to every seat that holds both viewer roles: all but the Post officer", () => {
    for (const court of ["kerala", "gujarat", "punjab-haryana"] as const) {
      for (const seat of seatsIn(court)) {
        assert.equal(seatHasRegistersTab(seat, court), seat !== "post-officer", `${court} ${seat}`);
      }
    }
  });

  it("comes after launch, behind its flag", () => {
    assert.equal(dashboard?.flag, "FF_COURT_DASHBOARD");
  });
});

describe("courtWaitingGroups", () => {
  it("keeps the rail's groups, and only built, non-empty queues in them", () => {
    const groups = courtWaitingGroups("kerala");
    assert.ok(groups.length > 0);
    for (const group of groups) {
      assert.ok(group.label, `${group.id} has no label`);
      assert.ok(group.icon, `${group.id} has no mark`);
      assert.ok(group.items.length > 0, `${group.id} is an empty heading`);
      for (const queue of group.items) {
        assert.ok(queue.href, `${queue.id} has no destination`);
        assert.ok(queue.count > 0, `${queue.id} is empty and still listed`);
      }
    }
  });

  it("totals each group from its own rows", () => {
    for (const group of courtWaitingGroups("kerala")) {
      const sum = group.items.reduce((total, item) => total + item.count, 0);
      assert.equal(group.total, sum, `${group.id} total disagrees with its rows`);
    }
  });

  /* The panel reads the rail's own data so the two cannot disagree about a queue. */
  it("takes each row's label and count from the rail's own row", () => {
    const rows = COURT_NAV_GROUPS.flatMap((group) => group.items);
    for (const group of courtWaitingGroups("kerala")) {
      for (const queue of group.items) {
        const row = rows.find((item) => item.id === queue.id);
        assert.ok(row);
        assert.equal(queue.label, row.label);
        assert.equal(queue.count, row.count);
      }
    }
  });
});

/**
 * The two combined rail layouts ("actions" and "schedule", `nav-layout.ts`) each fold
 * `COURT_NAV_GROUPS` into one row, differing in what they keep apart from it (owner,
 * 2026-09-21): "actions" keeps Today's hearings a tab of its own next to Bulk
 * reschedule hearings and Sign process; "schedule" keeps only the latter two, and folds
 * hearings in with everything else instead. Both read `COURT_NAV_GROUPS` rather than a
 * second list, so a row added to a group is folded in or kept apart by this same rule
 * without anyone updating a layout by hand.
 */
describe("the combined rail layouts", () => {
  const allIds = COURT_NAV_GROUPS.flatMap((group) => group.items.map((i) => i.id));

  it('keeps hearings a tab of its own under "actions", but not under "schedule"', () => {
    assert.deepEqual(
      courtNavKeptApart("actions", "kerala").map((item) => item.id),
      ["todays-hearings", "pending-orders", "sign-process"],
    );
    assert.deepEqual(
      courtNavKeptApart("schedule", "kerala").map((item) => item.id),
      ["pending-orders", "sign-process"],
    );
  });

  it("clubs every other row, none twice, in the rail's own order", () => {
    for (const layout of ["actions", "schedule"] as const) {
      const apart = new Set(courtNavKeptApart(layout, "kerala").map((item) => item.id));
      const clubbed = courtNavClubbed(layout, "kerala").map((item) => item.id);
      /* Every id `COURT_NAV_GROUPS` holds except what this layout keeps apart — same
         set, same relative order, nothing dropped and nothing duplicated. */
      assert.deepEqual(
        clubbed,
        allIds.filter((id) => !apart.has(id)),
      );
      assert.equal(new Set(clubbed).size, clubbed.length);
    }
    /* The one row that tells the two layouts apart: hearings are due work under
       "actions" and are not under "schedule". */
    assert.ok(courtNavClubbed("actions", "kerala").every((item) => item.id !== "todays-hearings"));
    assert.ok(courtNavClubbed("schedule", "kerala").some((item) => item.id === "todays-hearings"));
  });

  it("totals the combined row from the clubbed rows it stands for", () => {
    for (const layout of ["actions", "schedule"] as const) {
      const sum = courtNavClubbed(layout, "kerala").reduce(
        (total, item) => total + (item.count ?? 0),
        0,
      );
      assert.equal(courtNavClubbedTotal(layout, "kerala"), sum);
      assert.ok(sum > 0);
    }
    /* "actions" excludes hearings from its total, "schedule" folds them in — so the
       two totals disagree by exactly what Today's hearings carries. */
    const hearings = COURT_NAV_GROUPS.flatMap((g) => g.items).find(
      (item) => item.id === "todays-hearings",
    );
    assert.ok(hearings);
    assert.equal(
      courtNavClubbedTotal("schedule", "kerala") - courtNavClubbedTotal("actions", "kerala"),
      hearings.count ?? 0,
    );
  });

  it('builds "actions" as hearings and pending orders, the combined row, then Sign process', () => {
    const rows = courtNavRowsFor("actions", "kerala");
    assert.deepEqual(
      rows.map((item) => item.id),
      ["todays-hearings", "pending-orders", "todays-actions", "sign-process"],
    );
    assert.equal(rows[2].count, courtNavClubbedTotal("actions", "kerala"));
    assert.equal(rows[2].href, "/employee/todays-actions");
    assert.ok(isCourtNavCombinedRow(rows[2]));
    /* Every row a combined layout renders needs a mark of its own — the folded strip
       has no group left to carry it for a row promoted out of one. */
    for (const item of rows) {
      assert.ok(item.icon, `${item.id} has no mark for the folded rail`);
    }
  });

  it('builds "schedule" as the combined row, then Pending orders and Sign process', () => {
    const rows = courtNavRowsFor("schedule", "kerala");
    assert.deepEqual(
      rows.map((item) => item.id),
      ["todays-schedule", "pending-orders", "sign-process"],
    );
    assert.equal(rows[0].count, courtNavClubbedTotal("schedule", "kerala"));
    assert.equal(rows[0].href, "/employee/todays-schedule");
    assert.ok(isCourtNavCombinedRow(rows[0]));
    for (const item of rows) {
      assert.ok(item.icon, `${item.id} has no mark for the folded rail`);
    }
  });

  it("does not call a kept-apart row combined", () => {
    for (const layout of ["actions", "schedule"] as const) {
      for (const item of courtNavKeptApart(layout, "kerala")) {
        assert.ok(!isCourtNavCombinedRow(item), `${item.id} is not the combined row`);
      }
    }
  });

  it("answers active for the combined row on any clubbed destination", () => {
    assert.ok(isCourtNavCombinedActive("/employee/scrutiny", "actions", "kerala"));
    assert.ok(isCourtNavCombinedActive("/employee/hearings/schedule", "actions", "kerala"));
    /* Nested under a clubbed queue counts too — the same rule `isCourtNavActive`
       already gives that queue's own row. */
    assert.ok(isCourtNavCombinedActive("/employee/register-cases/r-1840", "schedule", "kerala"));
    /* Hearings are clubbed under "schedule" and are not under "actions" — the one
       route the two layouts must disagree about. */
    assert.ok(isCourtNavCombinedActive("/employee/hearings", "schedule", "kerala"));
    assert.ok(!isCourtNavCombinedActive("/employee/hearings", "actions", "kerala"));
  });

  it("does not answer active for a row it kept apart, or an unknown route", () => {
    for (const layout of ["actions", "schedule"] as const) {
      assert.ok(!isCourtNavCombinedActive("/employee/sign-process", layout, "kerala"));
      assert.ok(!isCourtNavCombinedActive("/employee/not-a-queue", layout, "kerala"));
    }
  });
});

/*
 * Who holds Case registerer alongside Scrutiny officer is staffed per state in this demo
 * (`scrutinyRegistersIn`, `SCR-11`). Where the Scrutiny officer registers, there is no
 * Register cases queue anywhere the court side lists its work.
 */
describe("Register cases by who registers", () => {
  it("keeps Register cases where someone else registers", () => {
    assert.ok(courtHasNavRow("kerala", "register-cases"));
    assert.ok(courtNavClubbed("actions", "kerala").some((item) => item.id === "register-cases"));
  });

  it("drops Register cases where scrutiny registers, and Sign A-Diary where no day A-Diary is signed", () => {
    for (const court of ["gujarat", "punjab-haryana"] as const) {
      const ids = (groups: typeof COURT_NAV_GROUPS) =>
        groups.flatMap((group) => group.items.map((item) => item.id));
      assert.deepEqual(
        ids(courtNavGroupsForCourt(COURT_NAV_GROUPS, court)),
        ids(COURT_NAV_GROUPS).filter((id) => id !== "register-cases" && id !== "sign-a-diary"),
      );
      for (const layout of ["actions", "schedule"] as const) {
        assert.ok(courtNavClubbed(layout, court).every((item) => item.id !== "register-cases"));
      }
      for (const group of courtWaitingGroups(court)) {
        assert.ok(group.items.every((item) => item.id !== "register-cases"));
      }
    }
  });
});

const ALPHA = resolveFlags({ FF_ALPHA_RELEASE: "true" });

/**
 * The PRD's launch items: every feature on but the Dashboard, which comes after launch
 * (`NAV-51`). Bulk reschedule hearings (`NAV-67`) shares Hearings' flag, as its page does,
 * so it shows wherever Today's hearings does.
 */
const LAUNCH: Flags = { ...ALPHA, FF_COURT_DASHBOARD: false };

/** Every row a seat's rail renders, standalone and grouped, in rail order. */
function railIds(court: CourtId, seat: CourtRole, flags: Flags = LAUNCH): string[] {
  return [
    ...courtNavItemsShown(courtNavItemsForSeat(COURT_NAV_LINKS, seat, court), flags),
    ...courtNavGroupsShown(
      courtNavGroupsForSeat(courtNavGroupsForCourt(COURT_NAV_GROUPS, court), seat, court),
      flags,
    ).flatMap((group) => group.items),
  ].map((item) => item.id);
}

/**
 * The Navigation PRD's court-side items (`navigation.md` §3.1, v0.87), shown by the roles
 * each seat holds (court-roles §3, v10.19), with the launch items' features on.
 */
describe("rows per seat at launch", () => {
  const TABLE: Record<CourtId, Partial<Record<CourtRole, number>>> = {
    kerala: {
      magistrate: 10,
      "bench-clerk": 8,
      "scrutiny-officer": 3,
      typist: 6,
      "post-officer": 1,
    },
    gujarat: {
      magistrate: 8,
      "bench-clerk": 8,
      "scrutiny-officer": 3,
      typist: 6,
      "post-officer": 1,
    },
    "punjab-haryana": {
      magistrate: 8,
      "bench-clerk": 8,
      typist: 6,
      ahlmad: 6,
      "post-officer": 1,
    },
  };

  it("gives every seat in every state the PRD's rows for the roles it holds", () => {
    for (const [court, seats] of Object.entries(TABLE) as [CourtId, (typeof TABLE)[CourtId]][]) {
      assert.deepEqual(Object.keys(seats).sort(), [...seatsIn(court)].sort(), court);
      for (const seat of seatsIn(court)) {
        assert.equal(railIds(court, seat).length, seats[seat], `${court} ${seat}`);
      }
    }
  });

  it("gives Kerala's Magistrate the launch items in rail order", () => {
    assert.deepEqual(railIds("kerala", "magistrate"), [
      "all-cases",
      "todays-hearings",
      "pending-orders",
      "schedule-hearing",
      "bulk-reschedule",
      "register-cases",
      "cognizance",
      "applications",
      "sign-process",
      "sign-a-diary",
    ]);
  });

  it("gives the scrutiny officer and the post officer only their own rows", () => {
    for (const court of ["kerala", "gujarat"] as const) {
      assert.deepEqual(railIds(court, "scrutiny-officer"), [
        "all-cases",
        "scrutiny",
        "approve-registrations",
      ]);
    }
    for (const court of ["kerala", "gujarat", "punjab-haryana"] as const) {
      assert.deepEqual(railIds(court, "post-officer"), ["sign-process"]);
    }
  });

  it("gives the Ahlmad what its roles show: order data, scrutiny and registrations", () => {
    assert.deepEqual(railIds("punjab-haryana", "ahlmad"), [
      "all-cases",
      "todays-hearings",
      "pending-orders",
      "scrutiny",
      "applications",
      "approve-registrations",
    ]);
  });

  it("hides Register cases from someone who also scrutinises (NAV-57)", () => {
    assert.ok(railIds("kerala", "magistrate").includes("register-cases"));
    assert.ok(!railIds("gujarat", "scrutiny-officer").includes("register-cases"));
    assert.ok(!railIds("punjab-haryana", "ahlmad").includes("register-cases"));
  });
});

describe("rows that come after launch", () => {
  it("show only with their flags on: the Dashboard for its viewers", () => {
    assert.deepEqual(railIds("kerala", "magistrate", ALPHA), [
      "dashboard",
      ...railIds("kerala", "magistrate"),
    ]);
    assert.deepEqual(railIds("kerala", "typist", ALPHA), [
      "dashboard",
      ...railIds("kerala", "typist"),
    ]);
    assert.deepEqual(railIds("kerala", "post-officer", ALPHA), ["sign-process"]);
  });

  it("leave only the connected queues with every flag off, as in production today", () => {
    assert.deepEqual(railIds("kerala", "magistrate", FLAGS_OFF), ["register-cases"]);
    assert.deepEqual(railIds("kerala", "scrutiny-officer", FLAGS_OFF), [
      "scrutiny",
      "approve-registrations",
    ]);
    assert.deepEqual(railIds("kerala", "typist", FLAGS_OFF), []);
  });

  it("offers Configurations, in the profile menu, to every seat but the post officer", () => {
    for (const seat of [
      "magistrate",
      "bench-clerk",
      "scrutiny-officer",
      "typist",
      "ahlmad",
    ] as const)
      assert.ok(seatHasConfigurations(seat), seat);
    assert.equal(seatHasConfigurations("post-officer"), false);
  });
});

describe("the rail's groups", () => {
  it("are Hearings, Actions, and Process and signing", () => {
    assert.deepEqual(
      COURT_NAV_GROUPS.map((group) => group.label),
      ["Hearings", "Actions", "Process and signing"],
    );
    const hearings = COURT_NAV_GROUPS.find((group) => group.id === "hearings");
    assert.deepEqual(
      hearings?.items.map((item) => item.id),
      ["todays-hearings", "pending-orders", "schedule-hearing", "bulk-reschedule"],
    );
  });

  it("leave out what the PRD does not put in the panel", () => {
    const ids = [...COURT_NAV_LINKS, ...COURT_NAV_GROUPS.flatMap((group) => group.items)].map(
      (item) => item.id,
    );
    for (const gone of [
      "registers",
      "approve-copy",
      "configurations",
      "sign",
      "sign-forms",
      "sign-orders",
      "sign-bail-bonds",
      "sign-deposition",
      "sign-evidence",
    ]) {
      assert.ok(!ids.includes(gone), gone);
    }
  });

  it("call the process line Process management", () => {
    const rows = COURT_NAV_GROUPS.flatMap((group) => group.items);
    assert.equal(rows.find((item) => item.id === "sign-process")?.label, "Process management");
  });
});

describe("court Settings trail", () => {
  it("names Settings in the bar, since the page shows no title of its own", () => {
    assert.deepEqual(courtTrail("/employee/settings"), [{ label: "Settings" }]);
    assert.deepEqual(courtTrail("/employee/settingsx"), []);
  });
});

/**
 * Register cases: outside the sandbox the backend decides who sees it (agreed with
 * engineering, 2026-12-21); in the sandbox the seat rules do, `NAV-57` included.
 */
describe("Register cases follows the backend outside the sandbox", () => {
  const scrutinises = [...SCRUTINY_ACTIONS];
  const scrutinisesAndRegisters = [...SCRUTINY_ACTIONS, ...REGISTRATION_ACTIONS];

  it("is the backend's to decide only outside the sandbox, once actions are known", () => {
    assert.equal(navRowDecidedByBackend("register-cases", scrutinisesAndRegisters, false), true);
    assert.equal(navRowDecidedByBackend("register-cases", scrutinisesAndRegisters, true), false);
    assert.equal(navRowDecidedByBackend("register-cases", [], false), false);
    assert.equal(navRowDecidedByBackend("scrutiny", scrutinisesAndRegisters, false), false);
  });

  it("shows to a scrutiny officer the backend lets register, and not to one it does not", () => {
    // The test build reads the backend (`api`), the case this rule is for.
    assert.equal(IS_SANDBOX, false);
    assert.equal(
      seatHasNavRow("scrutiny-officer", "register-cases", "kerala", scrutinisesAndRegisters),
      true,
    );
    assert.equal(seatHasNavRow("scrutiny-officer", "register-cases", "kerala", scrutinises), false);
    assert.equal(seatHasNavRow("magistrate", "register-cases", "kerala", scrutinises), false);
  });

  it("leaves the seat rules to decide when no actions are known", () => {
    assert.equal(seatHasNavRow("scrutiny-officer", "register-cases", "kerala"), false);
    assert.equal(seatHasNavRow("magistrate", "register-cases", "kerala"), true);
  });

  it("reaches the rail's groups", () => {
    const ids = courtNavGroupsForSeat(COURT_NAV_GROUPS, "scrutiny-officer", "kerala", [
      ...scrutinisesAndRegisters,
    ]).flatMap((group) => group.items.map((item) => item.id));
    assert.ok(ids.includes("register-cases"));
  });
});
