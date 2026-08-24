import assert from "node:assert/strict";
import test from "node:test";

import { messageBodyRendersMarkdown } from "./messageBodyRendering.ts";

test("matches MessageRow's non-Markdown body branches", () => {
  assert.equal(messageBodyRendersMarkdown({ body: "plain", kind: 9 }), true);
  assert.equal(
    messageBodyRendersMarkdown({ body: "+![ghost](image.png)", kind: 40008 }),
    false,
  );
  assert.equal(
    messageBodyRendersMarkdown({ body: "![ghost](image.png)", kind: 48100 }),
    false,
  );
  assert.equal(
    messageBodyRendersMarkdown({
      body: "<!-- buzz:wave:v1 -->\nSomeone waved at you.",
      kind: 9,
    }),
    false,
  );
});
