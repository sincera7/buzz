import { fromMarkdown } from "mdast-util-from-markdown";

import { formatTimelineMessages } from "@/features/messages/lib/formatTimelineMessages";
import { getThreadReplies } from "@/shared/api/tauri";
import type { RelayEvent, ThreadCursor } from "@/shared/api/types";
import remarkSpoilers from "@/shared/lib/remarkSpoilers";
import { rewriteRelayUrl } from "@/shared/lib/mediaUrl";
import type { ImageGalleryItem } from "./imageLightbox";
import { isVideoMedia } from "./mediaEntry";
import { parseImetaTags } from "./parseImeta";

type MarkdownImageNode = {
  alt?: string;
  children?: MarkdownImageNode[];
  identifier?: string;
  type: string;
  url?: string;
};

const PAGE_LIMIT = 200;
const MAX_PAGES = 500;

function markdownImagesForMessage(
  message: ReturnType<typeof formatTimelineMessages>[number],
): ImageGalleryItem[] {
  if (!message.body.includes("![")) return [];

  const imetaByUrl = parseImetaTags(message.tags ?? []);
  const definitions = new Map<string, string>();
  const images: Array<{
    alt?: string;
    hidden: boolean;
    identifier?: string;
    url?: string;
  }> = [];
  const visit = (node: MarkdownImageNode, hidden = false) => {
    const hiddenBySpoiler = hidden || node.type === "spoiler";
    if (node.type === "definition" && node.identifier && node.url) {
      if (!definitions.has(node.identifier)) {
        definitions.set(node.identifier, node.url);
      }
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
  const tree = fromMarkdown(message.body) as MarkdownImageNode;
  remarkSpoilers()(tree);
  visit(tree);

  return images.flatMap(({ alt, hidden, identifier, url }, imageIndex) => {
    // Preserve the source occurrence index even for hidden spoilers so this
    // identity stays aligned with the DOM's per-message trigger ordering.
    if (hidden) return [];
    const src = url ?? (identifier ? definitions.get(identifier) : undefined);
    if (!src) return [];
    const imeta = imetaByUrl.get(src);
    if (isVideoMedia(src, imeta?.m)) return [];
    return [
      {
        alt,
        dim: imeta?.dim,
        occurrenceId: `${message.id}:${imageIndex}`,
        resolvedSrc: rewriteRelayUrl(src),
        src,
      },
    ];
  });
}

async function loadThreadImages(
  channelId: string,
  rootId: string,
): Promise<ImageGalleryItem[]> {
  const events: RelayEvent[] = [];
  let cursor: ThreadCursor | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const response = await getThreadReplies(rootId, channelId, {
      cursor,
      limit: PAGE_LIMIT,
    });
    events.push(...response.events);
    if (!response.nextCursor) {
      // Use the timeline's canonical edit/deletion projection before parsing
      // markdown. Raw aux events are not messages and must never become slides.
      return formatTimelineMessages(events, null, undefined, null).flatMap(
        markdownImagesForMessage,
      );
    }
    cursor = response.nextCursor;
  }
  throw new Error(`Thread ${rootId} exceeded the gallery page safety limit.`);
}

export function openThreadImageGallery(
  trigger: HTMLElement,
  localItems: ImageGalleryItem[] | undefined,
  fallbackItem: ImageGalleryItem,
  onLoad: (items: ImageGalleryItem[]) => void,
): void {
  void extendThreadImageGallery(
    trigger,
    localItems ?? [fallbackItem],
    onLoad,
  ).catch(() => {
    // The local image remains usable when the thread query fails.
  });
}

async function extendThreadImageGallery(
  trigger: HTMLElement,
  localItems: ImageGalleryItem[],
  onLoad: (items: ImageGalleryItem[]) => void,
): Promise<void> {
  const messageRow = trigger.closest<HTMLElement>(
    "[data-testid='message-row']",
  );
  const rootId = messageRow?.dataset.imageGalleryThreadRootId;
  const channelId = messageRow?.dataset.imageGalleryChannelId;
  if (!rootId || !channelId) return;

  const itemsByOccurrence = new Map(
    localItems.map((item) => [item.occurrenceId, item] as const),
  );
  for (const item of await loadThreadImages(channelId, rootId)) {
    if (!itemsByOccurrence.has(item.occurrenceId)) {
      itemsByOccurrence.set(item.occurrenceId, item);
    }
  }
  const items = [...itemsByOccurrence.values()];
  if (items.length > localItems.length) onLoad(items);
}
