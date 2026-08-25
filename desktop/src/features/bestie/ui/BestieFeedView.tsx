import { Inbox, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import * as React from "react";

import { BESTIE_FEED_MOCK_ITEMS } from "@/features/bestie/data/bestieFeedMock";
import {
  type BestieFeedFilter,
  type BestiePanelState,
  filterBestieFeedItems,
  getVisibleBestieFeedItems,
  reduceBestiePanelState,
  sortBestieFeedItems,
} from "@/features/bestie/lib/bestieFeed";
import { BestieFeedCard } from "@/features/bestie/ui/BestieFeedCard";
import { BestieFeedPanel } from "@/features/bestie/ui/BestieFeedPanel";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

const FILTER_LABELS: Record<BestieFeedFilter, string> = {
  all: "Bestie",
  messages: "Messages",
  tasks: "Tasks",
};

function greetingForHour(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function BestieFeedView({ onOpenInbox }: { onOpenInbox: () => void }) {
  const [filter, setFilter] = React.useState<BestieFeedFilter>("all");
  const [query, setQuery] = React.useState("");
  const [snoozedUntilById, setSnoozedUntilById] = React.useState<
    Record<string, number>
  >({});
  const [lastSnoozedId, setLastSnoozedId] = React.useState<string | null>(null);
  const [panelState, dispatchPanel] = React.useReducer(reduceBestiePanelState, {
    mode: "closed",
  } satisfies BestiePanelState);
  const now = Date.now();

  const visibleItems = React.useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return filterBestieFeedItems(
      getVisibleBestieFeedItems(
        sortBestieFeedItems(BESTIE_FEED_MOCK_ITEMS),
        snoozedUntilById,
        now,
      ),
      filter,
    ).filter((item) => {
      if (!normalizedQuery) return true;
      return [
        item.actor.name,
        item.reason,
        item.source.label,
        item.summary,
        item.title,
      ].some((value) => value.toLowerCase().includes(normalizedQuery));
    });
  }, [filter, now, query, snoozedUntilById]);

  const panelItem =
    panelState.mode === "closed"
      ? null
      : (BESTIE_FEED_MOCK_ITEMS.find((item) => item.id === panelState.itemId) ??
        null);
  const lastSnoozedItem = lastSnoozedId
    ? (BESTIE_FEED_MOCK_ITEMS.find((item) => item.id === lastSnoozedId) ?? null)
    : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-muted/20">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <main
          className="mx-auto w-full max-w-4xl px-4 pb-16 pt-10 sm:px-7 sm:pt-14"
          data-testid="bestie-feed-main"
        >
          <div className="mx-auto max-w-3xl">
            <div aria-hidden="true" className="text-4xl">
              🐝
            </div>
            <h1 className="mt-5 max-w-xl text-balance text-3xl font-medium leading-tight tracking-tight text-muted-foreground sm:text-4xl">
              {greetingForHour(new Date().getHours())}. Here’s what your Bestie
              wants you to know today.
            </h1>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Badge
                className="normal-case tracking-normal"
                variant="secondary"
              >
                Organized by Chief of Staff
              </Badge>
              <Badge className="normal-case tracking-normal" variant="outline">
                Prototype data
              </Badge>
            </div>
          </div>

          <div className="sticky top-3 z-30 mx-auto mt-10 flex max-w-3xl flex-col gap-3 rounded-[1.4rem] border border-border/60 bg-background/90 p-2 shadow-sm backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
            <div
              aria-label="Bestie Feed sections"
              className="flex min-w-0 items-center gap-1 overflow-x-auto"
              role="tablist"
            >
              {(Object.keys(FILTER_LABELS) as BestieFeedFilter[]).map(
                (nextFilter) => (
                  <Button
                    aria-selected={filter === nextFilter}
                    className="rounded-full"
                    data-active={filter === nextFilter}
                    data-testid={`bestie-filter-${nextFilter}`}
                    key={nextFilter}
                    onClick={() => setFilter(nextFilter)}
                    role="tab"
                    size="sm"
                    type="button"
                    variant={filter === nextFilter ? "secondary" : "ghost"}
                  >
                    {nextFilter === "all" ? <Sparkles /> : null}
                    {FILTER_LABELS[nextFilter]}
                  </Button>
                ),
              )}
              <Button
                className="rounded-full text-muted-foreground"
                data-testid="bestie-open-inbox"
                onClick={onOpenInbox}
                size="sm"
                type="button"
                variant="ghost"
              >
                <Inbox />
                Inbox
              </Button>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="relative min-w-0 flex-1 sm:w-52 sm:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label="Search Bestie Feed"
                  className="h-8 rounded-full border-0 bg-muted/60 pl-8 shadow-none"
                  data-testid="bestie-search"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search"
                  value={query}
                />
              </div>
              <Button
                aria-label="Bestie Feed preferences"
                className="rounded-full text-muted-foreground"
                disabled
                size="icon"
                title="Feed preferences are coming next"
                type="button"
                variant="ghost"
              >
                <SlidersHorizontal />
              </Button>
            </div>
          </div>

          {lastSnoozedItem ? (
            <div
              aria-live="polite"
              className="mx-auto mt-4 flex max-w-3xl items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/90 px-4 py-3 text-sm"
              data-testid="bestie-snooze-notice"
            >
              <span className="truncate">
                Snoozed “{lastSnoozedItem.title}”
              </span>
              <Button
                onClick={() => {
                  setSnoozedUntilById((current) => {
                    const next = { ...current };
                    delete next[lastSnoozedItem.id];
                    return next;
                  });
                  setLastSnoozedId(null);
                }}
                size="xs"
                type="button"
                variant="ghost"
              >
                Undo
              </Button>
            </div>
          ) : null}

          <div
            className="mx-auto mt-4 flex max-w-3xl flex-col gap-4"
            data-testid="bestie-feed"
          >
            {visibleItems.length > 0 ? (
              visibleItems.map((item) => (
                <BestieFeedCard
                  item={item}
                  key={item.id}
                  onChat={() =>
                    dispatchPanel({ itemId: item.id, type: "open-chat" })
                  }
                  onReply={() =>
                    dispatchPanel({ itemId: item.id, type: "open-reply" })
                  }
                  onSnooze={() => {
                    setSnoozedUntilById((current) => ({
                      ...current,
                      [item.id]: Date.now() + 4 * 60 * 60 * 1_000,
                    }));
                    setLastSnoozedId(item.id);
                  }}
                />
              ))
            ) : (
              <div className="rounded-[1.75rem] border border-dashed border-border/70 bg-background/60 px-6 py-16 text-center">
                <p className="font-medium">Nothing needs you here.</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try another section or clear your search.
                </p>
              </div>
            )}
          </div>
        </main>
      </div>

      <BestieFeedPanel
        item={panelItem}
        onOpenChange={(open) => {
          if (!open && panelState.mode !== "closed") {
            const triggerTestId = `bestie-${panelState.mode}-${panelState.itemId}`;
            dispatchPanel({ type: "close" });
            window.requestAnimationFrame(() => {
              window.requestAnimationFrame(() => {
                document
                  .querySelector<HTMLButtonElement>(
                    `[data-testid="${triggerTestId}"]`,
                  )
                  ?.focus();
              });
            });
          }
        }}
        state={panelState}
      />
    </div>
  );
}
