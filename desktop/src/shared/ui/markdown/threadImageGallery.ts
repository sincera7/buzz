import { getConfigNudgeAuthorPubkey } from "@/features/messages/ui/configNudgeAuthPubkey";
import { buildCompleteThreadReplies } from "@/features/messages/lib/threadPanel";
import type { TimelineMessage } from "@/features/messages/types";
import type { UserProfileLookup } from "@/features/profile/lib/identity";
import { normalizePubkey } from "@/shared/lib/pubkey";
import type { ImageGalleryItem } from "./imageLightbox";
import { projectMessageMedia } from "./messageMediaProjection";

type ThreadImageGalleryContext = {
  knownAgentPubkeys?: ReadonlySet<string>;
  messages?: readonly TimelineMessage[];
  profiles?: UserProfileLookup;
  relayOrigin?: string | null;
  rootId?: string | null;
};

function projectCanonicalGallery(
  context: ThreadImageGalleryContext,
  trigger: HTMLElement,
): ReturnType<typeof projectMessageMedia> {
  const metadataSource =
    trigger.closest<HTMLElement>("[data-image-gallery-thread-root-id]") ??
    trigger.closest<HTMLElement>("[data-image-gallery-scope]");
  const rootId =
    context.rootId ?? metadataSource?.dataset.imageGalleryThreadRootId;
  const messages = context.messages;
  if (!rootId || !messages) return [];
  const messageById = new Map(messages.map((message) => [message.id, message]));
  const root = messageById.get(rootId);
  if (!root) return [];
  const ordered = [root, ...buildCompleteThreadReplies(messages, rootId)];
  const isKnownAgentPubkey = (pubkey: string) => {
    const normalized = normalizePubkey(pubkey);
    return (
      context.knownAgentPubkeys?.has(normalized) === true ||
      context.profiles?.[normalized]?.isAgent === true
    );
  };
  return ordered.flatMap((message) =>
    projectMessageMedia(message, {
      configNudgeAuthorPubkey: getConfigNudgeAuthorPubkey(
        message,
        isKnownAgentPubkey,
      ),
      relayOrigin: context.relayOrigin ?? null,
    }),
  );
}

export function openThreadImageGallery(
  trigger: HTMLElement,
  localItems: ImageGalleryItem[] | undefined,
  fallbackItem: ImageGalleryItem,
  context: ThreadImageGalleryContext,
  onLoad: (items: ImageGalleryItem[]) => void,
): void {
  const local = localItems ?? [fallbackItem];
  const localByOccurrence = new Map(
    local.flatMap((item) =>
      item.occurrenceId ? [[item.occurrenceId, item] as const] : [],
    ),
  );
  const projected = projectCanonicalGallery(context, trigger).flatMap(
    (item) => {
      const mounted = item.occurrenceId
        ? localByOccurrence.get(item.occurrenceId)
        : undefined;
      if (item.hidden) return mounted ? [mounted] : [];
      return [
        {
          ...item,
          thumbnailBox: mounted?.thumbnailBox,
          thumbnailCornerRadii: mounted?.thumbnailCornerRadii,
          trigger: mounted?.trigger,
        },
      ];
    },
  );
  if (projected.length === 0) return;

  const unchanged =
    projected.length === local.length &&
    projected.every(
      (item, index) =>
        item.occurrenceId === local[index]?.occurrenceId &&
        item.src === local[index]?.src,
    );
  if (!unchanged) {
    // Preserve the opener's mounted occurrence for the overlay's first render.
    // A synchronous replacement would pair the DOM-derived index with the
    // expanded list and can select a newly inserted collapsed descendant.
    queueMicrotask(() => onLoad(projected));
  }
}
