import * as React from "react";

import type { UserProfileLookup } from "@/features/profile/lib/identity";
import type { TimelineMessage } from "@/features/messages/types";

export type ThreadImageGalleryContextValue = {
  knownAgentPubkeys?: ReadonlySet<string>;
  messages?: readonly TimelineMessage[];
  profiles?: UserProfileLookup;
  relayOrigin?: string | null;
  rootId?: string | null;
};

const ThreadImageGalleryContext =
  React.createContext<ThreadImageGalleryContextValue>({});

export const ThreadImageGalleryProvider = ThreadImageGalleryContext.Provider;

export function useThreadImageGalleryContext() {
  return React.useContext(ThreadImageGalleryContext);
}

export function provideThreadImageGallery(
  children: React.ReactNode,
  value: ThreadImageGalleryContextValue,
) {
  return (
    <ThreadImageGalleryContext.Provider value={value}>
      {children}
    </ThreadImageGalleryContext.Provider>
  );
}
