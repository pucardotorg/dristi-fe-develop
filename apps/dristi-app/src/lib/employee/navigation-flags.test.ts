import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import type { FlagName } from "@/lib/flags/flags";
import { FLAGS_OFF, resolveFlags, type Flags } from "@/lib/flags/resolve";

import {
  COURT_CONFIGURATIONS,
  COURT_NAV_GROUPS,
  COURT_NAV_LINKS,
  COURT_REGISTERS_TAB,
  COURT_SETTINGS,
  courtNavClubbed,
  courtNavGroupsFor,
  courtNavGroupsForFlags,
  courtNavItemsForFlags,
  courtNavRowIndex,
  courtNavRowsFor,
  navRowShownByFlags,
} from "./navigation";

const ALL_ON = resolveFlags({ FF_ALPHA_RELEASE: "true" });

const ids = (items: { id: string }[]) => items.map((item) => item.id);

/** Every flag off but the ones named: one feature switched on in production. */
const only = (...names: FlagName[]): Flags => ({
  ...FLAGS_OFF,
  ...Object.fromEntries(names.map((name) => [name, true])),
});

describe("court rail rows behind feature flags", () => {
  it("keeps only the connected screens with every flag off", () => {
    assert.deepEqual(ids(courtNavItemsForFlags(COURT_NAV_LINKS, FLAGS_OFF)), []);
    const groups = courtNavGroupsForFlags(COURT_NAV_GROUPS, FLAGS_OFF);
    assert.deepEqual(
      groups.flatMap((group) => ids(group.items)),
      ["scrutiny", "register-cases", "approve-registrations"],
    );
    assert.deepEqual(ids(groups), ["actions"], "groups left empty are dropped");
    for (const extra of [COURT_REGISTERS_TAB, COURT_CONFIGURATIONS, COURT_SETTINGS]) {
      assert.equal(navRowShownByFlags(extra.id, FLAGS_OFF), false, extra.id);
    }
  });

  it("changes nothing with every flag on", () => {
    assert.deepEqual(courtNavItemsForFlags(COURT_NAV_LINKS, ALL_ON), COURT_NAV_LINKS);
    assert.deepEqual(courtNavGroupsForFlags(COURT_NAV_GROUPS, ALL_ON), COURT_NAV_GROUPS);
  });

  it("hides the combined rows and the split cognizance rows with their features", () => {
    assert.equal(navRowShownByFlags("todays-actions", FLAGS_OFF), false);
    assert.equal(navRowShownByFlags("cognizance-with-delay", FLAGS_OFF), false);
    assert.equal(navRowShownByFlags("todays-actions", ALL_ON), true);
    const split = courtNavGroupsForFlags(courtNavGroupsFor("split"), only("FF_COURT_COGNIZANCE"));
    const cognizance = split
      .flatMap((group) => group.items)
      .find((item) => item.id === "cognizance");
    assert.deepEqual(ids(cognizance?.children ?? []), [
      "cognizance-without-delay",
      "cognizance-with-delay",
    ]);
  });

  it("hides All cases with its feature", () => {
    assert.equal(navRowShownByFlags("all-cases", FLAGS_OFF), false);
    assert.equal(navRowShownByFlags("all-cases", ALL_ON), true);
  });

  it("shows the Registers tab with Registers' own flag, not the Dashboard's", () => {
    assert.equal(navRowShownByFlags("registers", only("FF_COURT_DASHBOARD")), false);
    assert.equal(navRowShownByFlags("registers", only("FF_COURT_REGISTERS")), true);
    assert.equal(navRowShownByFlags("dashboard", only("FF_COURT_REGISTERS")), false);
  });

  it("puts Bulk reschedule hearings behind Hearings, like the page it opens", () => {
    assert.equal(navRowShownByFlags("bulk-reschedule", only("FF_COURT_HEARINGS")), true);
    assert.equal(navRowShownByFlags("bulk-reschedule", FLAGS_OFF), false);
  });

  it("leaves hidden queues out of the combined layouts and their screens", () => {
    assert.deepEqual(ids(courtNavClubbed("actions", "kerala", undefined, FLAGS_OFF)), [
      "scrutiny",
      "register-cases",
      "approve-registrations",
    ]);
    assert.deepEqual(
      ids(courtNavRowsFor("actions", "kerala", undefined, FLAGS_OFF)),
      [],
      "the combined row goes with its feature, and the kept-apart rows with theirs",
    );
    assert.ok(
      ids(courtNavRowsFor("actions", "kerala", undefined, ALL_ON)).includes("todays-actions"),
    );
  });
});

/* ── Every row and its page switch on and off together ─────────────────────────────── */

const APP_DIR = fileURLToPath(new URL("../../app/", import.meta.url));

type RouteFile = { route: string; file: string; layout: boolean };

/** Every `layout.tsx` and `page.tsx` under the app, with the route it serves. */
function routeFiles(dir: string): RouteFile[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry): RouteFile[] => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return routeFiles(path);
    if (entry.name !== "layout.tsx" && entry.name !== "page.tsx") return [];
    const segments = relative(APP_DIR, dir)
      .split(sep)
      .filter((segment) => segment !== "" && !/^\(.*\)$/.test(segment));
    return [{ route: `/${segments.join("/")}`, file: path, layout: entry.name === "layout.tsx" }];
  });
}

const REQUIRED = routeFiles(APP_DIR).flatMap(({ route, file, layout }) => {
  const flag = /requireFlag\("([A-Z_]+)"\)/.exec(readFileSync(file, "utf8"))?.[1];
  return flag ? [{ route, flag, layout }] : [];
});

/**
 * The flag a route's page checks: its own `page.tsx`'s, else the nearest `layout.tsx`
 * above it — the one Next renders closest to the page.
 */
function pageFlag(href: string): string | undefined {
  const own = REQUIRED.find((entry) => !entry.layout && entry.route === href);
  if (own) return own.flag;
  return REQUIRED.filter(
    (entry) => entry.layout && (href === entry.route || href.startsWith(`${entry.route}/`)),
  ).sort((a, b) => b.route.length - a.route.length)[0]?.flag;
}

describe("court rail rows and their pages", () => {
  it("reads the flags the court pages check", () => {
    assert.equal(pageFlag("/employee/registers"), "FF_COURT_REGISTERS");
    assert.equal(pageFlag("/employee/hearings/bulk-reschedule"), "FF_COURT_HEARINGS");
    assert.equal(pageFlag("/employee/scrutiny"), undefined);
  });

  /* A row with no flag over a flagged page opens "Page not found" in production; a row
     with a different flag shows while its page is off, or hides while it is on. */
  for (const row of courtNavRowIndex()) {
    if (!row.href) continue;
    it(`gives ${row.id} the flag its page checks`, () => {
      assert.equal(row.flag, pageFlag(row.href ?? ""), `${row.id} opens ${row.href}`);
    });
  }
});
