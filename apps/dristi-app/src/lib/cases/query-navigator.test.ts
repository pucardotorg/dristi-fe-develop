import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";

import { clearedFilters, parseCasesQuery } from "./query";
import { createCasesQueryNavigator, SEARCH_WAIT_MS } from "./query-navigator";

const FILTERED = parseCasesQuery({ stage: "scrutiny" });

describe("cases query navigator", () => {
  let visited: string[] = [];
  const navigate = (href: string) => void visited.push(href);

  beforeEach(() => {
    visited = [];
    mock.timers.enable({ apis: ["setTimeout"] });
  });
  afterEach(() => mock.timers.reset());

  it("writes a search once, after the typing stops", () => {
    const navigator = createCasesQueryNavigator(FILTERED);
    navigator.searchSoon("ra", navigate);
    mock.timers.tick(SEARCH_WAIT_MS - 1);
    navigator.searchSoon("raj", navigate);
    mock.timers.tick(SEARCH_WAIT_MS - 1);
    assert.deepEqual(visited, []);
    mock.timers.tick(1);
    assert.deepEqual(visited, ["/cases?q=raj&stage=scrutiny"]);
  });

  it("clearing the filters drops a waiting search, so nothing comes back", () => {
    const navigator = createCasesQueryNavigator(FILTERED);
    navigator.searchSoon("raj", navigate);
    navigator.go(clearedFilters(), navigate);
    mock.timers.tick(SEARCH_WAIT_MS * 4);
    assert.deepEqual(visited, ["/cases"]);
  });

  it("a filter changed while a search waits keeps both", () => {
    const navigator = createCasesQueryNavigator(FILTERED);
    navigator.searchSoon("raj", navigate);
    navigator.go({ stage: [] }, navigate);
    mock.timers.tick(SEARCH_WAIT_MS * 4);
    assert.deepEqual(visited, ["/cases?q=raj"]);
  });

  it("a search typed before the cleared page has loaded does not restore the filters", () => {
    const navigator = createCasesQueryNavigator(FILTERED);
    navigator.go(clearedFilters(), navigate);
    navigator.searchSoon("raj", navigate);
    mock.timers.tick(SEARCH_WAIT_MS);
    assert.deepEqual(visited, ["/cases", "/cases?q=raj"]);
  });

  it("a page that loads while a search waits does not lose the search", () => {
    const navigator = createCasesQueryNavigator(FILTERED);
    navigator.searchSoon("raj", navigate);
    navigator.sync(parseCasesQuery({}));
    navigator.go({ bookmarked: true }, navigate);
    assert.deepEqual(visited, ["/cases?bookmarked=1&q=raj"]);
  });

  it("follows the URL after Back, and stays quiet once cancelled", () => {
    const navigator = createCasesQueryNavigator(FILTERED);
    navigator.go(clearedFilters(), navigate);
    navigator.sync(FILTERED);
    navigator.go({ bookmarked: true }, navigate);
    navigator.searchSoon("raj", navigate);
    navigator.cancel();
    mock.timers.tick(SEARCH_WAIT_MS * 4);
    assert.deepEqual(visited, ["/cases", "/cases?bookmarked=1&stage=scrutiny"]);
  });
});
