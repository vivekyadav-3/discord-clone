"use client";

import { Mic, Headset, Settings, MicOff, VolumeX, Sun, Moon } from "lucide-react";
import { useState, useEffect } from "react";
import { UserButton, useClerk } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { ActionTooltip } from "@/components/action-tooltip";

interface UserProfileProps {
  profile: {
    name: string;
    imageUrl: string;
  };
}

export const UserProfile = ({ profile }: UserProfileProps) => {
  const [isMuted,    setIsMuted]    = useState(false);
  const [isDeafened, setIsDeafened] = useState(false);
  const [mounted,    setMounted]    = useState(false);
  
  const { openUserProfile } = useClerk();
  const { resolvedTheme, setTheme } = useTheme();
  
  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = resolvedTheme === "dark";

  return (
    <div className="flex items-center gap-x-2 px-2 py-2 bg-discord-server/80 border-t border-discord-active/30 flex-shrink-0">
      {/* Avatar + name */}
      <div className="flex items-center gap-x-2 flex-1 min-w-0 hover:bg-discord-hover rounded-md px-1.5 py-1 cursor-pointer transition-colors group">
        <div className="relative flex-shrink-0" suppressHydrationWarning>
          <div>
            {mounted ? (
              <UserButton
                afterSignOutUrl="/"
                appearance={{
                  elements: { avatarBox: "h-8 w-8 rounded-full" },
                }}
              />
            ) : (
              <div className="h-8 w-8 rounded-full bg-zinc-700 animate-pulse" />
            )}
          </div>
          {/* Online status dot */}
          <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-discord-positive border-2 border-discord-server" />
        </div>
        <div className="flex flex-col min-w-0" onClick={() => openUserProfile()}>
          <p className="text-discord-text-header text-xs font-semibold line-clamp-1 group-hover:text-white transition-colors">
            {profile.name}
          </p>
          <p className="text-discord-text-muted text-[10px] line-clamp-1">
            {isMuted ? "🔇 Muted" : isDeafened ? "🔕 Deafened" : "Online"}
          </p>
        </div>
      </div>

      {/* Voice controls */}
      <div className="flex items-center flex-shrink-0">
        <ActionTooltip label={isMuted ? "Unmute" : "Mute"} side="top">
          <button
            onClick={() => setIsMuted(!isMuted)}
            className={cn(
              "p-1.5 rounded-md transition-all hover:scale-110 active:scale-95",
              isMuted
                ? "text-discord-danger hover:bg-discord-danger/10"
                : "text-discord-text-muted hover:text-discord-text-normal hover:bg-discord-hover"
            )}
          >
            {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        </ActionTooltip>

        <ActionTooltip label={isDeafened ? "Undeafen" : "Deafen"} side="top">
          <button
            onClick={() => setIsDeafened(!isDeafened)}
            className={cn(
              "p-1.5 rounded-md transition-all hover:scale-110 active:scale-95",
              isDeafened
                ? "text-discord-danger hover:bg-discord-danger/10"
                : "text-discord-text-muted hover:text-discord-text-normal hover:bg-discord-hover"
            )}
          >
            {isDeafened ? <VolumeX className="h-4 w-4" /> : <Headset className="h-4 w-4" />}
          </button>
        </ActionTooltip>

        <ActionTooltip label="User Settings" side="top">
          <button 
            onClick={() => openUserProfile()}
            className="p-1.5 rounded-md text-discord-text-muted hover:text-discord-text-normal hover:bg-discord-hover transition-all hover:scale-110 active:scale-95"
          >
            <Settings className="h-4 w-4" />
          </button>
        </ActionTooltip>

        {/* Animated theme toggle */}
        <ActionTooltip label={mounted ? (isDark ? "Light mode" : "Dark mode") : "Theme"} side="top">
          <button
            onClick={() => setTheme(isDark ? "light" : "dark")}
            className="p-1.5 rounded-md text-discord-text-muted hover:text-discord-text-normal hover:bg-discord-hover transition-all hover:scale-110 active:scale-95 relative overflow-hidden"
          >
            {mounted ? (
              <AnimatePresence mode="wait" initial={false}>
                {isDark ? (
                  <motion.span
                    key="sun"
                    initial={{ rotate: -90, scale: 0, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: 90, scale: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="block"
                  >
                    <Sun className="h-4 w-4" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="moon"
                    initial={{ rotate: 90, scale: 0, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: -90, scale: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="block"
                  >
                    <Moon className="h-4 w-4" />
                  </motion.span>
                )}
              </AnimatePresence>
            ) : (
              <div className="h-4 w-4" /> // Blank placeholder matching the icon size during SSR
            )}
          </button>
        </ActionTooltip>
      </div>
    </div>
  );
};
