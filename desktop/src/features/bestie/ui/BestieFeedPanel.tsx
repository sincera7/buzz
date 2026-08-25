import { Bot, SendHorizontal } from "lucide-react";
import * as React from "react";

import type {
  BestieFeedItem,
  BestiePanelState,
} from "@/features/bestie/lib/bestieFeed";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/sheet";
import { Textarea } from "@/shared/ui/textarea";

type PanelMessage = {
  author: "bestie" | "source" | "you";
  content: string;
  id: string;
};

function initialMessages(
  item: BestieFeedItem,
  mode: "reply" | "chat",
): PanelMessage[] {
  if (mode === "chat") {
    return [
      {
        author: "bestie",
        content: `I pulled “${item.title}” into our conversation. Ask me to summarize it, weigh the priority, or help plan a response.`,
        id: `${item.id}-bestie-context`,
      },
    ];
  }

  const sourceMessages =
    item.visual.type === "messages" ? item.visual.messages : [item.summary];
  return sourceMessages.map((content, index) => ({
    author: "source" as const,
    content,
    id: `${item.id}-source-${index}`,
  }));
}

export function BestieFeedPanel({
  item,
  onOpenChange,
  state,
}: {
  item: BestieFeedItem | null;
  onOpenChange: (open: boolean) => void;
  state: BestiePanelState;
}) {
  const mode = state.mode === "closed" ? null : state.mode;
  const [draft, setDraft] = React.useState("");
  const [messages, setMessages] = React.useState<PanelMessage[]>([]);

  React.useEffect(() => {
    if (!item || !mode) {
      setDraft("");
      setMessages([]);
      return;
    }
    setDraft("");
    setMessages(initialMessages(item, mode));
  }, [item, mode]);

  if (!item || !mode) return null;

  const isChat = mode === "chat";
  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content) return;

    setMessages((current) => [
      ...current,
      { author: "you", content, id: `${item.id}-you-${current.length}` },
      ...(isChat
        ? [
            {
              author: "bestie" as const,
              content: `I’d keep this near the top because “${item.reason.toLowerCase()}.” The source is pinned above so we can turn this into a concrete next step together.`,
              id: `${item.id}-bestie-${current.length}`,
            },
          ]
        : []),
    ]);
    setDraft("");
  };

  return (
    <Sheet onOpenChange={onOpenChange} open>
      <SheetContent
        aria-describedby="bestie-panel-description"
        className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-[30rem]"
        data-testid={`bestie-${mode}-panel`}
        side="right"
      >
        <SheetHeader className="border-b border-border/60 px-5 pb-4 pt-5 pr-14 text-left">
          <div className="flex items-center gap-2">
            {isChat ? <Bot className="h-4 w-4" /> : null}
            <SheetTitle>
              {isChat
                ? "Bestie · About this item"
                : `Reply in ${item.source.label}`}
            </SheetTitle>
          </div>
          <SheetDescription id="bestie-panel-description">
            {isChat
              ? "A private, item-scoped conversation with the organizing agent."
              : "The source conversation stays attached to this draft."}
          </SheetDescription>
          <Badge
            className="mt-1 w-fit normal-case tracking-normal"
            variant="outline"
          >
            Prototype conversation · nothing is sent
          </Badge>
        </SheetHeader>

        <div className="border-b border-border/60 bg-muted/25 px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Pinned context
          </p>
          <p className="mt-1 text-sm font-semibold">{item.title}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {item.source.label} · {item.reason}
          </p>
        </div>

        <div
          aria-live="polite"
          className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-5"
          data-testid="bestie-panel-transcript"
        >
          {messages.map((message) => (
            <div
              className={
                message.author === "you"
                  ? "ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-foreground px-4 py-2.5 text-sm text-background"
                  : "mr-auto max-w-[92%] rounded-2xl rounded-bl-md bg-muted px-4 py-2.5 text-sm text-foreground"
              }
              data-author={message.author}
              key={message.id}
            >
              {message.content}
            </div>
          ))}
        </div>

        <form className="border-t border-border/60 p-4" onSubmit={handleSubmit}>
          <Textarea
            aria-label={isChat ? "Ask Bestie about this item" : "Write a reply"}
            autoFocus
            className="min-h-24 resize-none"
            data-testid="bestie-panel-input"
            onChange={(event) => setDraft(event.target.value)}
            placeholder={
              isChat ? "Ask Bestie about this item…" : "Write a reply…"
            }
            value={draft}
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">
              {isChat
                ? "Context stays scoped to this card."
                : "Prototype only."}
            </span>
            <Button disabled={!draft.trim()} size="sm" type="submit">
              <SendHorizontal />
              {isChat ? "Ask Bestie" : "Add reply"}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
