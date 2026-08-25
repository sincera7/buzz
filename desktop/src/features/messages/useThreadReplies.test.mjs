import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("thread replies own complete relay pagination for every thread consumer", async () => {
  const source = await readFile(
    new URL("./useThreadReplies.ts", import.meta.url),
    "utf8",
  );
  assert.match(source, /const THREAD_PAGE_LIMIT = 200/);
  assert.match(source, /const MAX_THREAD_PAGES = 500/);
  assert.match(
    source,
    /for \(let page = 0; page < MAX_THREAD_PAGES; page \+= 1\)/,
  );
  assert.match(source, /cursor = response\.nextCursor/);
  assert.match(source, /if \(!response\.nextCursor\)/);
  assert.match(
    source,
    /return loadThreadReplies\(queryClient, activeChannel\.id, openThreadRootId\)/,
  );
  assert.match(
    source,
    /queryFn: \(\) => loadThreadReplies\(queryClient, channelId, rootId\)/,
  );
});

test("thread replies trust the relay-provided aux closure", async () => {
  const source = await readFile(
    new URL("./useThreadReplies.ts", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(
    source,
    /withThreadAux|fetchStructuralAuxForMessages|fetchAuxEventsByReference/,
  );
  assert.match(source, /replies\.push\(\.\.\.response\.events\)/);
});
