import assert from "node:assert/strict";
import test from "node:test";

import {
  filterBestieFeedItems,
  getVisibleBestieFeedItems,
  reduceBestiePanelState,
  sortBestieFeedItems,
} from "./bestieFeed.ts";

const item = (overrides = {}) => ({
  actor: { initials: "A", name: "Agent" },
  createdAt: 10,
  id: "item",
  kind: "message",
  priority: 1,
  reason: "Reason",
  source: { label: "#channel", type: "channel" },
  summary: "Summary",
  title: "Title",
  visual: { messages: ["Hello"], type: "messages" },
  ...overrides,
});

test("sortBestieFeedItems ranks by priority, recency, then stable id", () => {
  const items = [
    item({ id: "older", priority: 5, createdAt: 10 }),
    item({ id: "b", priority: 5, createdAt: 20 }),
    item({ id: "a", priority: 5, createdAt: 20 }),
    item({ id: "highest", priority: 8, createdAt: 1 }),
  ];

  assert.deepEqual(
    sortBestieFeedItems(items).map(({ id }) => id),
    ["highest", "a", "b", "older"],
  );
  assert.equal(items[0].id, "older");
});

test("filterBestieFeedItems separates messages from actionable work", () => {
  const items = [
    item({ id: "message" }),
    item({ id: "pr", kind: "pull-request" }),
    item({ id: "agent", kind: "agent-update" }),
  ];

  assert.deepEqual(
    filterBestieFeedItems(items, "messages").map(({ id }) => id),
    ["message"],
  );
  assert.deepEqual(
    filterBestieFeedItems(items, "tasks").map(({ id }) => id),
    ["pr", "agent"],
  );
});

test("getVisibleBestieFeedItems hides only active snoozes", () => {
  const items = [item({ id: "active" }), item({ id: "expired" })];
  assert.deepEqual(
    getVisibleBestieFeedItems(items, { active: 200, expired: 99 }, 100).map(
      ({ id }) => id,
    ),
    ["expired"],
  );
});

test("reduceBestiePanelState keeps only one floating panel open", () => {
  const reply = reduceBestiePanelState(
    { mode: "closed" },
    { itemId: "message", type: "open-reply" },
  );
  assert.deepEqual(reply, { itemId: "message", mode: "reply" });
  assert.deepEqual(
    reduceBestiePanelState(reply, { itemId: "pr", type: "open-chat" }),
    { itemId: "pr", mode: "chat" },
  );
  assert.deepEqual(reduceBestiePanelState(reply, { type: "close" }), {
    mode: "closed",
  });
});
