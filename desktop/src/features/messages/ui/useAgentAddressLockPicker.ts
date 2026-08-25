import * as React from "react";

import type { usePersistentAgentAudience } from "@/features/messages/lib/persistentAgentAudience";
import type { UseMentionsResult } from "@/features/messages/lib/useMentions";
import type {
  AutocompleteEdit,
  UseRichTextEditorResult,
} from "@/features/messages/lib/useRichTextEditor";
import type { UserProfileLookup } from "@/features/profile/lib/identity";
import { detectPrefixQuery } from "@/shared/lib/detectPrefixQuery";
import { normalizePubkey, truncatePubkey } from "@/shared/lib/pubkey";
import type { ComposerAddressAgent } from "./ComposerAddressControls";
import type { MentionSuggestion } from "./MentionAutocomplete";

export function useAgentAddressLockPicker({
  applyAutocompleteEdit,
  audience,
  audienceScope,
  mentions,
  onPulseAddressLock,
  profiles,
  richText,
}: {
  applyAutocompleteEdit: (edit: AutocompleteEdit) => void;
  audience: ReturnType<typeof usePersistentAgentAudience>;
  audienceScope: string | null;
  mentions: UseMentionsResult;
  onPulseAddressLock: (pubkey: string) => void;
  profiles?: UserProfileLookup;
  richText: UseRichTextEditorResult;
}) {
  const lockedAgentPubkeys = React.useMemo(
    () => new Set(audience.pubkeys),
    [audience.pubkeys],
  );
  const unpinnedAgentPubkeysRef = React.useRef(new Set<string>());
  const unpinnedAudienceScopeRef = React.useRef(audienceScope);
  if (unpinnedAudienceScopeRef.current !== audienceScope) {
    unpinnedAudienceScopeRef.current = audienceScope;
    unpinnedAgentPubkeysRef.current.clear();
  }
  const lockedAgentNamesRef = React.useRef(new Map<string, string>());
  const [announcement, setAnnouncement] = React.useState("");
  const lockedAgents = React.useMemo<ComposerAddressAgent[]>(
    () =>
      audience.pubkeys.map((pubkey) => {
        const normalized = normalizePubkey(pubkey);
        const profile = profiles?.[normalized];
        const resolvedDisplayName =
          profile?.displayName?.trim() ||
          profile?.name?.trim() ||
          profile?.nip05Handle?.trim() ||
          mentions.getMentionDisplayName(normalized)?.trim();
        if (resolvedDisplayName) {
          lockedAgentNamesRef.current.set(normalized, resolvedDisplayName);
        }
        return {
          pubkey: normalized,
          displayName:
            resolvedDisplayName ??
            lockedAgentNamesRef.current.get(normalized) ??
            truncatePubkey(normalized),
          avatarUrl: profile?.avatarUrl ?? null,
        };
      }),
    [audience.pubkeys, mentions.getMentionDisplayName, profiles],
  );
  const removeAddressedAgent = React.useCallback(
    (pubkey: string) => {
      const normalized = normalizePubkey(pubkey);
      if (!audienceScope || !normalized) return;
      unpinnedAgentPubkeysRef.current.add(normalized);
      audience.removePubkey(normalized);
    },
    [audience.removePubkey, audienceScope],
  );
  const toggleAlwaysAddressAgent = React.useCallback(
    (suggestion: MentionSuggestion) => {
      const pubkey = normalizePubkey(suggestion.pubkey ?? "");
      if (!audienceScope || !pubkey || !suggestion.isAgent) return;

      if (lockedAgentPubkeys.has(pubkey)) {
        removeAddressedAgent(pubkey);
        setAnnouncement(
          `Stopped automatically mentioning ${suggestion.displayName}`,
        );
      } else {
        unpinnedAgentPubkeysRef.current.delete(pubkey);
        audience.addPubkey(pubkey);
        onPulseAddressLock(pubkey);
        setAnnouncement(`Automatically mentioning ${suggestion.displayName}`);
      }

      if (mentions.isMentionOpen) {
        const { text, cursor } = richText.getPlainTextAndCursor();
        const activeMention = detectPrefixQuery("@", text, cursor, [
          suggestion.displayName.toLowerCase(),
        ]);
        const queryStart = Math.max(
          0,
          Math.min(
            activeMention?.startIndex ?? mentions.mentionStartIndex,
            text.length,
          ),
        );
        applyAutocompleteEdit({
          replaceFromOffset: queryStart,
          replaceToOffset: Math.max(queryStart, Math.min(cursor, text.length)),
          insertText: "",
        });
        mentions.openMentionPicker(queryStart, "preserve");
      }
    },
    [
      applyAutocompleteEdit,
      audience.addPubkey,
      audienceScope,
      lockedAgentPubkeys,
      mentions.isMentionOpen,
      mentions.mentionStartIndex,
      mentions.openMentionPicker,
      onPulseAddressLock,
      removeAddressedAgent,
      richText.getPlainTextAndCursor,
    ],
  );

  const selectMentionSuggestion = React.useCallback(
    (suggestion: MentionSuggestion) => {
      const { cursor } = richText.getPlainTextAndCursor();
      applyAutocompleteEdit(mentions.insertMention(suggestion, cursor));
    },
    [
      applyAutocompleteEdit,
      mentions.insertMention,
      richText.getPlainTextAndCursor,
    ],
  );

  return {
    announcement,
    lockedAgents,
    lockedAgentPubkeys,
    removeAddressedAgent,
    selectMentionSuggestion,
    toggleAlwaysAddressAgent,
  };
}
