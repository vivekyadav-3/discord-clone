/**
 * Zustand store for client-side unread message counts.
 *
 * Philosophy: no DB reads, no schema changes.
 * We track "messages received while this channel wasn't active" using the
 * real-time socket stream. When a message arrives on channel X and the user
 * isn't currently viewing channel X, we increment that channel's counter.
 * Navigating to a channel clears its counter instantly.
 *
 * Usage:
 *   const { getCount, increment, clear } = useUnreadStore();
 */

import { create } from "zustand";

interface UnreadState {
  /** { [channelId]: unread count } */
  counts: Record<string, number>;
  /** Call when a new message arrives on a channel the user isn't viewing */
  increment: (channelId: string) => void;
  /** Call when the user navigates to a channel */
  clear: (channelId: string) => void;
  /** Returns the unread count for a channel (0 if none) */
  getCount: (channelId: string) => number;
}

export const useUnreadStore = create<UnreadState>((set, get) => ({
  counts: {},

  increment: (channelId) =>
    set((state) => ({
      counts: {
        ...state.counts,
        [channelId]: (state.counts[channelId] ?? 0) + 1,
      },
    })),

  clear: (channelId) =>
    set((state) => {
      const next = { ...state.counts };
      delete next[channelId];
      return { counts: next };
    }),

  getCount: (channelId) => get().counts[channelId] ?? 0,
}));
