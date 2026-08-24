import type { TimelineMessage } from "@/features/messages/types";
import {
  KIND_HUDDLE_STARTED,
  KIND_STREAM_MESSAGE_DIFF,
} from "@/shared/constants/kinds";
import { parseWaveMessageContent } from "./waveMessage";

/** Whether MessageRow renders this message body through the Markdown renderer. */
export function messageBodyRendersMarkdown(
  message: Pick<TimelineMessage, "body" | "kind">,
): boolean {
  if (
    message.kind === KIND_STREAM_MESSAGE_DIFF ||
    message.kind === KIND_HUDDLE_STARTED
  ) {
    return false;
  }

  return parseWaveMessageContent(message.body) === null;
}
