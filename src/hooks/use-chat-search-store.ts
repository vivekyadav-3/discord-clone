/**
 * Tiny store for the in-channel message search query.
 *
 * ChatSearchBar writes to this. ChatMessages reads from it.
 * This avoids passing a function prop from a Server Component to a Client Component
 * (which Next.js RSC prohibits — functions are not serializable).
 */

import { create } from "zustand";

interface ChatSearchState {
  query: string;
  setQuery: (q: string) => void;
  clear: () => void;
}

export const useChatSearchStore = create<ChatSearchState>((set) => ({
  query:    "",
  setQuery: (q) => set({ query: q }),
  clear:    ()  => set({ query: "" }),
}));
