import { gfmFromMarkdown } from "mdast-util-gfm";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfm } from "micromark-extension-gfm";

import { getConfigNudgeAuthorPubkey } from "@/features/messages/ui/configNudgeAuthPubkey";
import { messageBodyRendersMarkdown } from "@/features/messages/lib/messageBodyRendering";
import { formatTimelineMessages } from "@/features/messages/lib/formatTimelineMessages";
import { getThreadReference } from "@/features/messages/lib/threading";
import type { UserProfileLookup } from "@/features/profile/lib/identity";
import { getThreadReplies } from "@/shared/api/tauri";
import type { RelayEvent, ThreadCursor } from "@/shared/api/types";
import remarkSpoilers from "@/shared/lib/remarkSpoilers";
import { computeConfigNudge } from "@/shared/lib/computeConfigNudge";
import { normalizePubkey } from "@/shared/lib/pubkey";
import { rewriteRelayUrl } from "@/shared/lib/mediaUrl";
import type { ImageGalleryItem } from "./imageLightbox";
import { isVideoMedia } from "./mediaEntry";
import { parseImetaTags } from "./parseImeta";
import { buzzDeepLinkUrlTransform } from "./utils";

type MarkdownImageNode = {
  alt?: string;
  children?: MarkdownImageNode[];
  identifier?: string;
  type: string;
  url?: string;
};

type ThreadImageGalleryContext = {
  knownAgentPubkeys?: ReadonlySet<string>;
  profiles?: UserProfileLookup;
  relaySelfPubkey?: string | null;
};

const PAGE_LIMIT = 200;
const MAX_PAGES = 500;

type ThreadImageGallerySlot = ImageGalleryItem & {
  hidden: boolean;
};

type LoadedThreadImages = {
  messageIds: string[];
  slots: ThreadImageGallerySlot[];
};

function markdownImagesForMessage(
  message: ReturnType<typeof formatTimelineMessages>[number],
  context: ThreadImageGalleryContext,
): ThreadImageGallerySlot[] {
  if (!messageBodyRendersMarkdown(message)) return [];
  const isKnownAgentPubkey = (pubkey: string) => {
    const normalized = normalizePubkey(pubkey);
    return (
      context.knownAgentPubkeys?.has(normalized) === true ||
      context.profiles?.[normalized]?.isAgent === true
    );
  };
  const configNudgeAuthorPubkey = getConfigNudgeAuthorPubkey(
    message,
    isKnownAgentPubkey,
  );
  if (computeConfigNudge(message.body, true, configNudgeAuthorPubkey))
    return [];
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
  const tree = fromMarkdown(message.body, {
    extensions: [gfm()],
    mdastExtensions: [gfmFromMarkdown()],
  }) as MarkdownImageNode;
  remarkSpoilers()(tree);
  visit(tree);

  let imageIndex = 0;
  return images.flatMap(({ alt, hidden, identifier, url }) => {
    const rawSrc =
      url ?? (identifier ? definitions.get(identifier) : undefined) ?? "";
    const src = buzzDeepLinkUrlTransform(rawSrc, "src");
    const imeta = imetaByUrl.get(src);
    if (isVideoMedia(src, imeta?.m)) return [];

    // Even hidden or sanitized images consume a DOM ordinal. Keep the slot so
    // a locally revealed spoiler can be restored without disturbing order.
    const occurrenceId = `${message.id}:${imageIndex}`;
    imageIndex += 1;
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
}

async function loadThreadImages(
  channelId: string,
  rootId: string,
  context: ThreadImageGalleryContext,
): Promise<LoadedThreadImages> {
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
      const messages = formatTimelineMessages(
        events,
        null,
        undefined,
        null,
        context.profiles,
        undefined,
        undefined,
        undefined,
        context.relaySelfPubkey,
      );
      const contentEventsById = new Map(
        events
          .filter((event) => event.kind === 9 || event.kind === 11)
          .map((event) => [event.id, event]),
      );
      const directChildrenByParentId = new Map<string, typeof messages>();
      for (const message of messages) {
        const sourceEvent = contentEventsById.get(message.id);
        const parentId = sourceEvent
          ? getThreadReference(sourceEvent.tags).parentId
          : message.parentId;
        if (!parentId) continue;
        const children = directChildrenByParentId.get(parentId) ?? [];
        children.push(message);
        directChildrenByParentId.set(parentId, children);
      }
      const orderedMessages: typeof messages = [];
      const visited = new Set<string>();
      const appendDescendants = (parentId: string) => {
        for (const message of directChildrenByParentId.get(parentId) ?? []) {
          if (visited.has(message.id)) continue;
          visited.add(message.id);
          orderedMessages.push(message);
          appendDescendants(message.id);
        }
      };
      appendDescendants(rootId);
      orderedMessages.push(
        ...messages.filter((message) => !visited.has(message.id)),
      );
      return {
        messageIds: orderedMessages.map((message) => message.id),
        slots: orderedMessages.flatMap((message) =>
          markdownImagesForMessage(message, context),
        ),
      };
    }
    cursor = response.nextCursor;
  }
  throw new Error(`Thread ${rootId} exceeded the gallery page safety limit.`);
}

export function openThreadImageGallery(
  trigger: HTMLElement,
  localItems: ImageGalleryItem[] | undefined,
  fallbackItem: ImageGalleryItem,
  context: ThreadImageGalleryContext,
  onLoad: (items: ImageGalleryItem[]) => void,
): void {
  void extendThreadImageGallery(
    trigger,
    localItems ?? [fallbackItem],
    context,
    onLoad,
  ).catch(() => {
    // The local image remains usable when the thread query fails.
  });
}

async function extendThreadImageGallery(
  trigger: HTMLElement,
  localItems: ImageGalleryItem[],
  context: ThreadImageGalleryContext,
  onLoad: (items: ImageGalleryItem[]) => void,
): Promise<void> {
  const metadataSource =
    trigger.closest<HTMLElement>("[data-image-gallery-thread-root-id]") ??
    trigger.closest<HTMLElement>("[data-image-gallery-scope]");
  const rootId = metadataSource?.dataset.imageGalleryThreadRootId;
  const channelId = metadataSource?.dataset.imageGalleryChannelId;
  if (!rootId || !channelId) return;

  const localByOccurrence = new Map(
    localItems.flatMap((item) =>
      item.occurrenceId ? [[item.occurrenceId, item] as const] : [],
    ),
  );
  const { messageIds, slots } = await loadThreadImages(
    channelId,
    rootId,
    context,
  );
  const slotsByMessageId = new Map<string, ThreadImageGallerySlot[]>();
  for (const slot of slots) {
    const messageId = slot.occurrenceId?.split(":", 1)[0];
    if (!messageId) continue;
    const messageSlots = slotsByMessageId.get(messageId) ?? [];
    messageSlots.push(slot);
    slotsByMessageId.set(messageId, messageSlots);
  }
  const localItemsByMessageId = new Map<string, ImageGalleryItem[]>();
  for (const item of localItems) {
    const messageId = item.occurrenceId?.split(":", 1)[0];
    if (!messageId) continue;
    const messageItems = localItemsByMessageId.get(messageId) ?? [];
    messageItems.push(item);
    localItemsByMessageId.set(messageId, messageItems);
  }
  const rootItems = localItems.filter(
    (item) =>
      item.occurrenceId?.startsWith(`${rootId}:`) ||
      (!item.occurrenceId && item.trigger === trigger),
  );
  const replyItems = messageIds.flatMap((messageId) => {
    const messageSlots = slotsByMessageId.get(messageId) ?? [];
    const slotOccurrenceIds = new Set(
      messageSlots.map((item) => item.occurrenceId),
    );
    const projectedItems = messageSlots.flatMap((item) => {
      const localItem = item.occurrenceId
        ? localByOccurrence.get(item.occurrenceId)
        : undefined;
      if (item.hidden) return localItem ? [localItem] : [];
      return [
        localItem
          ? {
              ...item,
              thumbnailBox: localItem.thumbnailBox,
              thumbnailCornerRadii: localItem.thumbnailCornerRadii,
              trigger: localItem.trigger,
            }
          : item,
      ];
    });
    const renderedOnlyItems = (
      localItemsByMessageId.get(messageId) ?? []
    ).filter((item) => !slotOccurrenceIds.has(item.occurrenceId));
    return [...projectedItems, ...renderedOnlyItems];
  });
  const orderedItems = [...rootItems, ...replyItems];
  const unchanged =
    orderedItems.length === localItems.length &&
    orderedItems.every(
      (item, index) =>
        item.occurrenceId === localItems[index]?.occurrenceId &&
        item.src === localItems[index]?.src,
    );
  if (!unchanged) onLoad(orderedItems);
}
