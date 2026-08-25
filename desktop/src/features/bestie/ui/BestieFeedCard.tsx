import {
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  GitPullRequest,
  MessageSquareReply,
  Sparkles,
} from "lucide-react";

import type { BestieFeedItem } from "@/features/bestie/lib/bestieFeed";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/tooltip";

type BestieFeedCardProps = {
  item: BestieFeedItem;
  onChat: () => void;
  onReply: () => void;
  onSnooze: () => void;
};

const timestampFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
});

function formatCardTimestamp(timestamp: number) {
  const date = new Date(timestamp * 1_000);
  const today = new Date();
  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  ).getTime();
  const startOfDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
  const dayDifference = Math.round(
    (startOfToday - startOfDate) / (24 * 60 * 60 * 1_000),
  );
  const dayLabel =
    dayDifference === 0
      ? "Today"
      : dayDifference === 1
        ? "Yesterday"
        : dateFormatter.format(date);

  return `${dayLabel}, ${timestampFormatter.format(date)}`;
}

function SupportingVisual({ item }: { item: BestieFeedItem }) {
  const visual = item.visual;

  if (visual.type === "messages") {
    return (
      <div
        className="flex flex-col items-start gap-1.5"
        data-testid="bestie-message-visual"
      >
        {visual.messages.map((message) => (
          <div
            className="max-w-[34rem] rounded-2xl bg-muted/70 px-4 py-2.5 text-sm leading-relaxed text-foreground"
            key={message}
          >
            {message}
          </div>
        ))}
      </div>
    );
  }

  if (visual.type === "pull-request") {
    const checksGreen =
      visual.checksPassed === visual.checksTotal && visual.checksTotal > 0;
    return (
      <div
        className="rounded-2xl border border-border/60 bg-muted/25 p-4"
        data-testid="bestie-pull-request-visual"
      >
        <div className="flex flex-wrap items-center gap-2">
          <GitPullRequest className="h-4 w-4 text-violet-500" />
          <span className="text-sm font-semibold">
            {visual.repository} #{visual.number}
          </span>
          <Badge variant="outline">{visual.status}</Badge>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2
              className={checksGreen ? "text-emerald-500" : "text-amber-500"}
            />
            {visual.checksPassed}/{visual.checksTotal} checks passed
          </span>
          <span>{visual.reviewLabel}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl border border-border/60 bg-muted/25 p-4"
      data-testid="bestie-agent-update-visual"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">Prototype progress</span>
        <span className="text-xs tabular-nums text-muted-foreground">
          {visual.completed}/{visual.total}
        </span>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {visual.steps.map((step, index) => {
          const complete = index < visual.completed;
          return (
            <div
              className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground"
              key={step}
            >
              {complete ? (
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <Check className="h-3 w-3" />
                </span>
              ) : (
                <Circle className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate">{step}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function IconAction({
  children,
  label,
  onClick,
  testId,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  testId: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          aria-label={label}
          className="h-10 w-10 rounded-full bg-muted/50"
          data-testid={testId}
          onClick={onClick}
          size="icon"
          type="button"
          variant="ghost"
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function BestieFeedCard({
  item,
  onChat,
  onReply,
  onSnooze,
}: BestieFeedCardProps) {
  const headingId = `bestie-card-heading-${item.id}`;

  return (
    <article
      aria-labelledby={headingId}
      className="rounded-[1.75rem] border border-border/55 bg-background/95 p-5 shadow-sm sm:p-7"
      data-bestie-kind={item.kind}
      data-testid={`bestie-card-${item.id}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <time dateTime={new Date(item.createdAt * 1_000).toISOString()}>
          {formatCardTimestamp(item.createdAt)}
        </time>
        <Badge className="normal-case tracking-normal" variant="secondary">
          {item.reason}
        </Badge>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <div
          aria-label={item.actor.name}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-foreground text-xs font-semibold text-background"
          role="img"
        >
          {item.actor.initials}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{item.actor.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {item.source.label}
          </p>
        </div>
      </div>

      <h2
        className="mt-5 text-balance text-xl font-semibold leading-tight tracking-tight sm:text-2xl"
        id={headingId}
      >
        {item.title}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {item.summary}
      </p>

      <div className="mt-5">
        <SupportingVisual item={item} />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <IconAction
            label={`Snooze ${item.title}`}
            onClick={onSnooze}
            testId={`bestie-snooze-${item.id}`}
          >
            <Clock3 />
          </IconAction>
          <IconAction
            label={`Reply about ${item.title}`}
            onClick={onReply}
            testId={`bestie-reply-${item.id}`}
          >
            <MessageSquareReply />
          </IconAction>
        </div>
        <Button
          className="h-10 rounded-full px-4"
          data-testid={`bestie-chat-${item.id}`}
          onClick={onChat}
          type="button"
          variant="secondary"
        >
          <span aria-hidden="true">🐝</span>
          Chat with Bestie
          <Sparkles className="h-4 w-4" />
        </Button>
      </div>
    </article>
  );
}
