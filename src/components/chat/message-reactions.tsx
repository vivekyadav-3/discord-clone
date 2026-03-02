"use client";

import { useState, useRef, useEffect } from "react";
import { useSocket } from "@/components/providers/socket-provider";
import { cn } from "@/lib/utils";

// Quick set of common Discord-like emoji reactions
const QUICK_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "😡", "🎉", "🔥", "✅", "👀"];

export interface Reaction {
  emoji: string;
  count: number;
  userIds: string[]; // profile IDs who reacted
}

interface MessageReactionsProps {
  messageId: string;
  channelId: string;
  currentProfileId: string;
  initialReactions?: Reaction[];
}

export const MessageReactions = ({
  messageId,
  channelId,
  currentProfileId,
  initialReactions = [],
}: MessageReactionsProps) => {
  const { socket } = useSocket();
  const [reactions, setReactions] = useState<Reaction[]>(initialReactions);
  const [showPicker, setShowPicker] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  // Close picker when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setShowPicker(false);
      }
    };
    if (showPicker) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showPicker]);

  // Listen for reaction updates from the server
  useEffect(() => {
    if (!socket) return;
    const key = `reaction:${messageId}`;
    socket.on(key, (updatedReactions: Reaction[]) => {
      setReactions(updatedReactions);
    });
    return () => { socket.off(key); };
  }, [socket, messageId]);

  const toggleReaction = (emoji: string) => {
    if (!socket) return;
    setShowPicker(false);

    // Optimistic update
    setReactions((prev) => {
      const existing = prev.find((r) => r.emoji === emoji);
      const hasReacted = existing?.userIds.includes(currentProfileId);

      if (hasReacted) {
        // Remove reaction
        return prev
          .map((r) =>
            r.emoji === emoji
              ? { ...r, count: r.count - 1, userIds: r.userIds.filter((id) => id !== currentProfileId) }
              : r
          )
          .filter((r) => r.count > 0);
      } else {
        // Add reaction
        if (existing) {
          return prev.map((r) =>
            r.emoji === emoji
              ? { ...r, count: r.count + 1, userIds: [...r.userIds, currentProfileId] }
              : r
          );
        }
        return [...prev, { emoji, count: 1, userIds: [currentProfileId] }];
      }
    });

    // Emit to server
    socket.emit("reaction:toggle", {
      messageId,
      channelId,
      emoji,
      profileId: currentProfileId,
    });
  };

  return (
    <div className="flex items-center flex-wrap gap-1 mt-1 relative">
      {/* Existing reactions */}
      {reactions.map((reaction) => {
        const hasReacted = reaction.userIds.includes(currentProfileId);
        return (
          <button
            key={reaction.emoji}
            onClick={() => toggleReaction(reaction.emoji)}
            className={cn(
              "reaction-pop flex items-center gap-x-1 px-2 py-0.5 rounded-[12px] text-xs font-medium transition-all border hover:scale-110 active:scale-95",
              hasReacted
                ? "bg-discord-brand/20 border-discord-brand/50 text-white"
                : "bg-discord-active/50 border-discord-active hover:border-discord-text-muted text-discord-text-normal"
            )}
          >
            <span className="text-base leading-none">{reaction.emoji}</span>
            <span>{reaction.count}</span>
          </button>
        );
      })}

      {/* Add reaction button */}
      <div className="relative" ref={pickerRef}>
        <button
          onClick={() => setShowPicker((p) => !p)}
          className="opacity-0 group-hover:opacity-100 flex items-center justify-center h-6 w-6 rounded-full bg-discord-active/50 border border-discord-active hover:border-discord-text-muted hover:bg-discord-hover transition-all hover:scale-110 text-discord-text-muted hover:text-discord-text-normal text-sm"
          title="Add reaction"
        >
          <span className="text-xs leading-none">😊</span>
        </button>

        {showPicker && (
          <div className="picker-animate absolute bottom-8 left-0 bg-discord-channel border border-discord-active rounded-xl shadow-2xl p-2 z-50 flex gap-1 flex-wrap w-[184px]">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => toggleReaction(emoji)}
                className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-discord-hover text-xl transition-all hover:scale-125 active:scale-95"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
