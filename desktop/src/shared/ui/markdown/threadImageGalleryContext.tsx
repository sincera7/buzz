import * as React from "react";

import type { UserProfileLookup } from "@/features/profile/lib/identity";

export type ThreadImageGalleryContextValue = {
  profiles?: UserProfileLookup;
  relaySelfPubkey?: string | null;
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
