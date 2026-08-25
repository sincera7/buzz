export type BestieFeedFilter = "all" | "messages" | "tasks";

type BestieFeedActor = {
  avatarUrl?: string;
  initials: string;
  name: string;
};

type BestieFeedSource = {
  label: string;
  type: "channel" | "pull-request" | "agent";
};

type BestieFeedItemBase = {
  actor: BestieFeedActor;
  createdAt: number;
  id: string;
  priority: number;
  reason: string;
  source: BestieFeedSource;
  summary: string;
  title: string;
};

export type BestieFeedItem =
  | (BestieFeedItemBase & {
      kind: "message";
      visual: {
        messages: string[];
        type: "messages";
      };
    })
  | (BestieFeedItemBase & {
      kind: "pull-request";
      visual: {
        checksPassed: number;
        checksTotal: number;
        number: number;
        repository: string;
        reviewLabel: string;
        status: "draft" | "open" | "merged" | "closed";
        type: "pull-request";
      };
    })
  | (BestieFeedItemBase & {
      kind: "agent-update";
      visual: {
        completed: number;
        steps: string[];
        total: number;
        type: "agent-update";
      };
    });

export type BestiePanelState =
  | { mode: "closed" }
  | { itemId: string; mode: "reply" | "chat" };

export type BestiePanelAction =
  | { itemId: string; type: "open-reply" | "open-chat" }
  | { type: "close" };

export function sortBestieFeedItems(items: readonly BestieFeedItem[]) {
  return [...items].sort(
    (left, right) =>
      right.priority - left.priority ||
      right.createdAt - left.createdAt ||
      left.id.localeCompare(right.id),
  );
}

export function filterBestieFeedItems(
  items: readonly BestieFeedItem[],
  filter: BestieFeedFilter,
) {
  if (filter === "all") return [...items];
  if (filter === "messages") {
    return items.filter((item) => item.kind === "message");
  }
  return items.filter((item) => item.kind !== "message");
}

export function getVisibleBestieFeedItems(
  items: readonly BestieFeedItem[],
  snoozedUntilById: Readonly<Record<string, number>>,
  now: number,
) {
  return items.filter((item) => (snoozedUntilById[item.id] ?? 0) <= now);
}

export function reduceBestiePanelState(
  _state: BestiePanelState,
  action: BestiePanelAction,
): BestiePanelState {
  if (action.type === "close") return { mode: "closed" };
  return {
    itemId: action.itemId,
    mode: action.type === "open-reply" ? "reply" : "chat",
  };
}
