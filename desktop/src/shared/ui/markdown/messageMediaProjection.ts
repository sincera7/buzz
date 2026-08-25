import { gfmFromMarkdown } from "mdast-util-gfm";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfm } from "micromark-extension-gfm";

import { hasLinkPreviewSuppression } from "@/features/messages/lib/formatTimelineMessages";
import { messageBodyRendersMarkdown } from "@/features/messages/lib/messageBodyRendering";
import type { TimelineMessage } from "@/features/messages/types";
import { computeConfigNudge } from "@/shared/lib/computeConfigNudge";
import { getLinkPreviewStyle } from "@/shared/lib/linkPreviewStylePreference";
import { rewriteRelayUrl } from "@/shared/lib/mediaUrl";
import remarkSpoilers from "@/shared/lib/remarkSpoilers";
import type { ImageGalleryItem } from "./imageLightbox";
import { isVideoMedia } from "./mediaEntry";
import { parseImetaTags } from "./parseImeta";
import { resolveMessageLinkPreviews } from "./useMessageLinkPreviews";
import { buzzDeepLinkUrlTransform } from "./utils";

type MarkdownNode = {
  alt?: string;
  children?: MarkdownNode[];
  identifier?: string;
  type: string;
  url?: string;
};

export type ProjectedMessageMedia = ImageGalleryItem & {
  hidden: boolean;
};

export type MessageMediaProjectionContext = {
  configNudgeAuthorPubkey?: string;
  relayOrigin: string | null;
};

/**
 * Project the lightbox-capable media a MessageRow can render, in renderer order.
 * This is the data-side contract for rows that are not mounted. Mounted rows
 * overlay geometry and reveal state by occurrenceId; they do not define order.
 */
export function projectMessageMedia(
  message: TimelineMessage,
  context: MessageMediaProjectionContext,
): ProjectedMessageMedia[] {
  if (
    !messageBodyRendersMarkdown(message) ||
    computeConfigNudge(message.body, true, context.configNudgeAuthorPubkey) !==
      null
  ) {
    return [];
  }

  const imetaByUrl = parseImetaTags(message.tags ?? []);
  const definitions = new Map<string, string>();
  const images: Array<{
    alt?: string;
    hidden: boolean;
    identifier?: string;
    url?: string;
  }> = [];
  const visit = (node: MarkdownNode, hidden = false) => {
    const hiddenBySpoiler = hidden || node.type === "spoiler";
    if (node.type === "definition" && node.identifier && node.url) {
      if (!definitions.has(node.identifier))
        definitions.set(node.identifier, node.url);
    } else if (node.type === "image") {
      images.push({ alt: node.alt, hidden: hiddenBySpoiler, url: node.url });
    } else if (node.type === "imageReference") {
      images.push({
        alt: node.alt,
        hidden: hiddenBySpoiler,
        identifier: node.identifier,
      });
    }
    node.children?.forEach((child) => {
      visit(child, hiddenBySpoiler);
    });
  };

  if (message.body.includes("![")) {
    const tree = fromMarkdown(message.body, {
      extensions: [gfm()],
      mdastExtensions: [gfmFromMarkdown()],
    }) as MarkdownNode;
    remarkSpoilers()(tree);
    visit(tree);
  }

  let occurrence = 0;
  const markdownMedia = images.flatMap(({ alt, hidden, identifier, url }) => {
    const rawSrc =
      url ?? (identifier ? definitions.get(identifier) : undefined) ?? "";
    const src = buzzDeepLinkUrlTransform(rawSrc, "src");
    const imeta = imetaByUrl.get(src);
    if (isVideoMedia(src, imeta?.m)) return [];
    const occurrenceId = `${message.id}:${occurrence}`;
    occurrence += 1;
    return [
      {
        alt,
        dim: imeta?.dim,
        hidden: hidden || !src,
        occurrenceId,
        resolvedSrc: rewriteRelayUrl(src),
        src,
      },
    ];
  });

  const previewMedia =
    getLinkPreviewStyle() === "rich"
      ? resolveMessageLinkPreviews({
          content: message.body,
          interactive: true,
          linkPreviewTags: message.tags,
          linkPreviewsSuppressed: hasLinkPreviewSuppression(message.tags),
          relayOrigin: context.relayOrigin,
        }).flatMap((preview) => {
          if (preview.imageState !== "image" || !preview.imageDataUrl)
            return [];
          const occurrenceId = `${message.id}:${occurrence}`;
          occurrence += 1;
          return [
            {
              alt: `Preview from ${preview.provider}`,
              hidden: false,
              occurrenceId,
              resolvedSrc: preview.imageDataUrl,
              src: undefined,
            },
          ];
        })
      : [];

  return [...markdownMedia, ...previewMedia];
}
