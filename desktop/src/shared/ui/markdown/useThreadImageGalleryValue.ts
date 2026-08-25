import * as React from "react";

import type { TimelineMessage } from "@/features/messages/types";
import type { UserProfileLookup } from "@/features/profile/lib/identity";
import { useRelayOrigin } from "@/shared/lib/useRelayOrigin";
import type { ThreadImageGalleryContextValue } from "@/shared/ui/markdown/threadImageGalleryContext";

/** Builds the canonical renderer projection scope without burdening surfaces. */
export function useThreadImageGalleryValue({
  additionalMessages = [],
  knownAgentPubkeys,
  messages,
  profiles,
  rootId,
}: {
  additionalMessages?: readonly TimelineMessage[];
  knownAgentPubkeys?: ReadonlySet<string>;
  messages: readonly TimelineMessage[];
  profiles?: UserProfileLookup;
  rootId?: string | null;
}): ThreadImageGalleryContextValue {
  const relayOrigin = useRelayOrigin();
  return React.useMemo(
    () => ({
      knownAgentPubkeys,
      messages: [...messages, ...additionalMessages],
      profiles,
      relayOrigin,
      rootId,
    }),
    [
      additionalMessages,
      knownAgentPubkeys,
      messages,
      profiles,
      relayOrigin,
      rootId,
    ],
  );
}
