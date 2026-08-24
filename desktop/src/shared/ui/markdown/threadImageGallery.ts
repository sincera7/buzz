import { fromMarkdown } from "mdast-util-from-markdown";

import { getThreadReplies } from "@/shared/api/tauri";
import type { RelayEvent, ThreadCursor } from "@/shared/api/types";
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

function markdownImagesForEvent(event: RelayEvent): ImageGalleryItem[] {
  if (!event.content.includes("![")) return [];

  const imetaByUrl = parseImetaTags(event.tags);
  const definitions = new Map<string, string>();
  const images: Array<{ alt?: string; identifier?: string; url?: string }> = [];
  const visit = (node: MarkdownImageNode) => {
    if (node.type === "definition" && node.identifier && node.url) {
      if (!definitions.has(node.identifier)) {
        definitions.set(node.identifier, node.url);
      }
    } else if (node.type === "image") {
      images.push({ alt: node.alt, url: node.url });
    } else if (node.type === "imageReference") {
      images.push({ alt: node.alt, identifier: node.identifier });
    }
    node.children?.forEach(visit);
  };
  visit(fromMarkdown(event.content) as MarkdownImageNode);

  return images.flatMap(({ alt, identifier, url }) => {
    const src = url ?? (identifier ? definitions.get(identifier) : undefined);
    if (!src) return [];
    const imeta = imetaByUrl.get(src);
    if (isVideoMedia(src, imeta?.m)) return [];
    return [{ alt, dim: imeta?.dim, resolvedSrc: rewriteRelayUrl(src), src }];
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
    if (!response.nextCursor) return events.flatMap(markdownImagesForEvent);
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

  const items = [...localItems, ...(await loadThreadImages(channelId, rootId))];
  if (items.length > localItems.length) onLoad(items);
}
