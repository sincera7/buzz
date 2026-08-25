import assert from "node:assert/strict";
import test from "node:test";

import { setLinkPreviewStyle } from "@/shared/lib/linkPreviewStylePreference";
import { projectMessageMedia } from "./messageMediaProjection.ts";

function message(overrides = {}) {
  return {
    id: "message",
    createdAt: 1,
    pubkey: "author",
    author: "Author",
    avatarUrl: null,
    time: "12:00 PM",
    body: "body",
    parentId: null,
    rootId: null,
    depth: 0,
    accent: false,
    edited: false,
    kind: 9,
    tags: [],
    ...overrides,
  };
}

const context = { relayOrigin: "https://relay.example" };
const sha = "a".repeat(64);
const previewUrl = "https://github.com/block/buzz/pull/6705";
const previewTag = [
  "link-preview",
  "snapshot",
  "1",
  previewUrl,
  "Preview title",
  "GitHub",
  "Description",
  `https://relay.example/media/${sha}.png`,
  sha,
  "",
  "",
];

test("projects renderer-order markdown images, references, and duplicate URLs", () => {
  setLinkPreviewStyle("compact");
  const projected = projectMessageMedia(
    message({
      body: [
        "![first](https://example.com/shared.png)",
        "![second][asset]",
        "![duplicate](https://example.com/shared.png)",
        "",
        "[asset]: https://example.com/reference.png",
      ].join("\n"),
      tags: [
        ["imeta", "url https://example.com/shared.png", "dim 80x60"],
        ["imeta", "url https://example.com/reference.png", "dim 20x30"],
      ],
    }),
    context,
  );

  assert.deepEqual(
    projected.map(({ alt, dim, occurrenceId, src }) => ({
      alt,
      dim,
      occurrenceId,
      src,
    })),
    [
      {
        alt: "first",
        dim: "80x60",
        occurrenceId: "message:0",
        src: "https://example.com/shared.png",
      },
      {
        alt: "second",
        dim: "20x30",
        occurrenceId: "message:1",
        src: "https://example.com/reference.png",
      },
      {
        alt: "duplicate",
        dim: "80x60",
        occurrenceId: "message:2",
        src: "https://example.com/shared.png",
      },
    ],
  );
});

test("keeps hidden and sanitized image ordinals while excluding video triggers", () => {
  setLinkPreviewStyle("compact");
  const projected = projectMessageMedia(
    message({
      body: [
        "||![secret](https://example.com/secret.png)||",
        "![video](https://example.com/clip.mp4)",
        "![unsafe](javascript:alert(1))",
        "![visible](https://example.com/visible.png)",
      ].join("\n"),
    }),
    context,
  );

  assert.deepEqual(
    projected.map(({ alt, hidden, occurrenceId, src }) => ({
      alt,
      hidden,
      occurrenceId,
      src,
    })),
    [
      {
        alt: "secret",
        hidden: true,
        occurrenceId: "message:0",
        src: "https://example.com/secret.png",
      },
      { alt: "unsafe", hidden: true, occurrenceId: "message:1", src: "" },
      {
        alt: "visible",
        hidden: false,
        occurrenceId: "message:2",
        src: "https://example.com/visible.png",
      },
    ],
  );
});

test("projects only renderer-visible rich sender snapshots", () => {
  const source = message({
    body: `${previewUrl}\n![body](https://example.com/body.png)`,
    tags: [previewTag],
  });

  setLinkPreviewStyle("compact");
  assert.deepEqual(
    projectMessageMedia(source, context).map((item) => item.occurrenceId),
    ["message:0"],
  );

  setLinkPreviewStyle("rich");
  const rich = projectMessageMedia(source, context);
  assert.deepEqual(
    rich.map(({ occurrenceId, src }) => ({ occurrenceId, src })),
    [
      { occurrenceId: "message:0", src: "https://example.com/body.png" },
      { occurrenceId: "message:1", src: undefined },
    ],
  );
  assert.match(rich[1].resolvedSrc, /media\/a{64}\.png$/);

  assert.deepEqual(
    projectMessageMedia(
      message({
        ...source,
        tags: [previewTag, ["link-preview", "none"]],
      }),
      context,
    ).map((item) => item.occurrenceId),
    ["message:0"],
  );
});

test("excludes non-markdown and config-nudge message bodies", () => {
  setLinkPreviewStyle("rich");
  assert.deepEqual(
    projectMessageMedia(
      message({ kind: 40008, body: "![diff](https://example.com/diff.png)" }),
      context,
    ),
    [],
  );
  assert.deepEqual(
    projectMessageMedia(
      message({
        body: [
          "![ghost](https://example.com/ghost.png)",
          "```buzz:config-nudge",
          JSON.stringify({
            agent_name: "Agent",
            agent_pubkey: "b".repeat(64),
            requirements: [{ surface: "env_key", key: "TOKEN" }],
          }),
          "```",
        ].join("\n"),
      }),
      { ...context, configNudgeAuthorPubkey: "b".repeat(64) },
    ),
    [],
  );
});
