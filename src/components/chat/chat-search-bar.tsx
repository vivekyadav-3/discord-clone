"use client";

import { useState, useEffect } from "react";
import { Search, X } from "lucide-react";
import { useChatSearchStore } from "@/hooks/use-chat-search-store";

interface ChatSearchBarProps {
  /** Passed as a serializable string from the Server Component parent. No function props. */
  channelName: string;
}

export const ChatSearchBar = ({ channelName }: ChatSearchBarProps) => {
  const [open, setOpen] = useState(false);
  const { query, setQuery, clear } = useChatSearchStore();

  // Reset search whenever the user switches channels
  useEffect(() => {
    clear();
    setOpen(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelName]);

  const handleChange = (val: string) => setQuery(val);

  const handleClose = () => {
    clear();
    setOpen(false);
  };

  return (
    <div className="flex items-center gap-x-1">
      {open && (
        <div className="flex items-center gap-x-2 bg-discord-server/60 rounded-md px-3 py-1 border border-discord-active/40 w-48">
          <Search className="h-3.5 w-3.5 text-discord-text-muted flex-shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => handleChange(e.target.value)}
            placeholder={`Search #${channelName}...`}
            className="flex-1 bg-transparent text-xs text-discord-text-normal placeholder:text-discord-text-muted outline-none min-w-0"
          />
        </div>
      )}
      <button
        onClick={open ? handleClose : () => setOpen(true)}
        title={open ? "Close search" : "Search messages (⌘F)"}
        className="p-1.5 rounded-md text-discord-text-muted hover:text-discord-text-normal hover:bg-discord-hover transition-all hover:scale-110 active:scale-95"
      >
        {open ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
      </button>
    </div>
  );
};
