"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Hash, Mic, Video, Settings } from "lucide-react";
import { useParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { ActionTooltip } from "@/components/action-tooltip";
import { MemberRole } from "@prisma/client";
import { useUnreadStore } from "@/hooks/use-unread-store";

const iconMap: Record<string, React.ReactNode> = {
  TEXT: <Hash className="flex-shrink-0 w-4 h-4 mr-1.5" />,
  AUDIO: <Mic className="flex-shrink-0 w-4 h-4 mr-1.5" />,
  VIDEO: <Video className="flex-shrink-0 w-4 h-4 mr-1.5" />,
};

interface ChannelItemProps {
  channel: { id: string; name: string; type: string };
  serverId: string;
  role?: MemberRole;
}

export const ChannelItem = ({ channel, serverId, role }: ChannelItemProps) => {
  const params   = useParams();
  const isActive = params?.channelId === channel.id;
  const { getCount, clear } = useUnreadStore();
  const unread = getCount(channel.id);

  // Clear badge when this channel becomes active
  useEffect(() => {
    if (isActive && unread > 0) clear(channel.id);
  }, [isActive, unread, channel.id, clear]);

  return (
    <Link
      href={`/servers/${serverId}/channels/${channel.id}`}
      className={cn(
        "group relative flex items-center gap-x-1.5 px-2 py-1.5 rounded-md transition-all duration-100 cursor-pointer",
        isActive
          ? "bg-discord-active text-discord-text-header"
          : "text-discord-text-muted hover:bg-discord-hover/60 hover:text-discord-text-normal"
      )}
    >
      {/* Active left indicator */}
      {isActive && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 bg-discord-text-header rounded-r-full" />
      )}

      <span
        className={cn(
          "transition-colors channel-icon",
          isActive ? "text-discord-text-header" : "text-discord-text-muted group-hover:text-discord-text-normal"
        )}
      >
        {iconMap[channel.type]}
      </span>

      <span className="line-clamp-1 text-sm font-medium flex-1 min-w-0">
        {channel.name}
      </span>

      {/* Unread badge — shown when not active and there are unread messages */}
      {!isActive && unread > 0 && (
        <span className="ml-auto flex-shrink-0 min-w-[18px] h-[18px] flex items-center justify-center bg-discord-danger text-white text-[10px] font-bold rounded-full px-1 leading-none">
          {unread > 99 ? "99+" : unread}
        </span>
      )}

      {/* Action icons on hover — only for mods/admins */}
      {role !== MemberRole.GUEST && (
        <div className="ml-auto hidden group-hover:flex items-center gap-x-1">
          <ActionTooltip label="Settings" side="top">
            <Settings className="h-3.5 w-3.5 opacity-70 hover:opacity-100 transition-opacity" />
          </ActionTooltip>
        </div>
      )}
    </Link>
  );
};
