"use client";

/**
 * Command Palette — Cmd+K (Win: Ctrl+K)
 *
 * Uses the `cmdk` library (already installed).
 * Allows users to quickly navigate to any channel or member in the current server.
 *
 * Trigger:  Cmd+K or Ctrl+K anywhere in the app
 * Close:    Escape or click outside
 * Navigate: Arrow keys + Enter, or click
 */

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Hash, Mic, Video, Users, X, Search } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// All icon lookups happen client-side — only serializable strings come from the server
const TYPE_ICONS: Record<string, React.ReactNode> = {
  TEXT:   <Hash  className="h-4 w-4" />,
  AUDIO:  <Mic   className="h-4 w-4" />,
  VIDEO:  <Video className="h-4 w-4" />,
  member: <Users className="h-4 w-4" />,
};

interface CommandPaletteItem {
  id:           string;
  name:         string;
  type:         "channel" | "member";
  channelType?: string;  // "TEXT" | "AUDIO" | "VIDEO"
  href:         string;
}

interface CommandPaletteProps {
  items: CommandPaletteItem[];
}

export const CommandPalette = ({ items }: CommandPaletteProps) => {
  const [open, setOpen]   = useState(false);
  const [query, setQuery] = useState("");
  const router            = useRouter();

  // Register Cmd+K / Ctrl+K globally
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const handleSelect = useCallback(
    (href: string) => {
      router.push(href);
      setOpen(false);
      setQuery("");
    },
    [router]
  );

  const channels = items.filter((i) => i.type === "channel");
  const members  = items.filter((i) => i.type === "member");

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
            onClick={() => setOpen(false)}
          />

          {/* Palette */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -8 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="fixed top-[20%] left-1/2 -translate-x-1/2 w-full max-w-lg z-50"
          >
            <Command
              className="bg-discord-channel border border-discord-active/40 rounded-xl shadow-2xl overflow-hidden"
              shouldFilter={false}
            >
              {/* Search input */}
              <div className="flex items-center gap-x-3 px-4 py-3 border-b border-discord-active/30">
                <Search className="h-4 w-4 text-discord-text-muted flex-shrink-0" />
                <Command.Input
                  autoFocus
                  value={query}
                  onValueChange={setQuery}
                  placeholder="Go to channel or member..."
                  className="flex-1 bg-transparent text-discord-text-normal placeholder:text-discord-text-muted text-sm outline-none"
                />
                <button
                  onClick={() => setOpen(false)}
                  className="text-discord-text-muted hover:text-discord-text-normal transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <Command.List className="max-h-72 overflow-y-auto discord-scrollbar py-2">
                <Command.Empty className="text-discord-text-muted text-sm text-center py-8">
                  No results for &ldquo;{query}&rdquo;
                </Command.Empty>

                {/* Channels */}
                {channels.length > 0 && (
                  <Command.Group
                    heading={
                      <span className="px-4 text-[10px] font-semibold uppercase tracking-widest text-discord-text-muted">
                        Channels
                      </span>
                    }
                  >
                    {channels
                      .filter((c) =>
                        c.name.toLowerCase().includes(query.toLowerCase())
                      )
                      .map((item) => (
                        <Command.Item
                          key={item.id}
                          value={item.id}
                          onSelect={() => handleSelect(item.href)}
                          className="flex items-center gap-x-3 px-4 py-2 mx-2 rounded-md cursor-pointer text-discord-text-muted hover:bg-discord-hover hover:text-discord-text-normal transition-colors data-[selected=true]:bg-discord-active data-[selected=true]:text-discord-text-header"
                        >
                          <span className="flex-shrink-0 text-discord-text-muted">
                            {TYPE_ICONS[item.channelType ?? "TEXT"]}
                          </span>
                          <span className="text-sm">{item.name}</span>
                        </Command.Item>
                      ))}
                  </Command.Group>
                )}

                {/* Members */}
                {members.length > 0 && (
                  <Command.Group
                    heading={
                      <span className="px-4 text-[10px] font-semibold uppercase tracking-widest text-discord-text-muted mt-2 block">
                        Members
                      </span>
                    }
                  >
                    {members
                      .filter((m) =>
                        m.name.toLowerCase().includes(query.toLowerCase())
                      )
                      .map((item) => (
                        <Command.Item
                          key={item.id}
                          value={item.id}
                          onSelect={() => handleSelect(item.href)}
                          className="flex items-center gap-x-3 px-4 py-2 mx-2 rounded-md cursor-pointer text-discord-text-muted hover:bg-discord-hover hover:text-discord-text-normal transition-colors data-[selected=true]:bg-discord-active data-[selected=true]:text-discord-text-header"
                        >
                          <span className="flex-shrink-0 text-discord-text-muted">
                            {TYPE_ICONS["member"]}
                          </span>
                          <span className="text-sm">{item.name}</span>
                        </Command.Item>
                      ))}
                  </Command.Group>
                )}
              </Command.List>

              {/* Footer hint */}
              <div className="flex items-center justify-between px-4 py-2 border-t border-discord-active/30">
                <span className="text-[10px] text-discord-text-muted">↑↓ Navigate</span>
                <span className="text-[10px] text-discord-text-muted">↵ Go · Esc Close</span>
              </div>
            </Command>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
