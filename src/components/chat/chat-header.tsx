// Server Component — no "use client".
// Client interactivity (search) is isolated in <ChatSearchBar />.
// MobileToggle renders ServerSidebar (server-only Clerk auth inside),
// so this file MUST remain a Server Component to avoid server-only conflicts.

import { Hash, Mic, Video } from "lucide-react";
import { MobileToggle } from "@/components/mobile-toggle";
import { UserAvatar } from "@/components/user-avatar";
import { SocketIndicator } from "@/components/socket-indicator";
import { CatchMeUpButton } from "@/components/chat/catch-me-up-button";
import { ChatSearchBar } from "@/components/chat/chat-search-bar";

const channelIcon: Record<string, React.ReactNode> = {
  TEXT:  <Hash  className="w-5 h-5 text-discord-text-muted mr-1.5" />,
  AUDIO: <Mic   className="w-5 h-5 text-discord-text-muted mr-1.5" />,
  VIDEO: <Video className="w-5 h-5 text-discord-text-muted mr-1.5" />,
};

interface ChatHeaderProps {
  serverId:     string;
  name:         string;
  type:         "channel" | "conversation";
  imageUrl?:    string;
  channelId?:   string;
  channelType?: string;
}

export const ChatHeader = ({
  serverId,
  name,
  type,
  imageUrl,
  channelId,
  channelType,
}: ChatHeaderProps) => {
  return (
    <div className="text-md font-semibold px-4 flex items-center h-12 border-b border-discord-active/50 bg-discord-channel flex-shrink-0 shadow-sm gap-x-2">
      <MobileToggle serverId={serverId} />

      {/* Icon + Name */}
      <div className="flex items-center min-w-0 flex-1">
        {type === "channel" && (
          <span className="flex-shrink-0">
            {channelIcon[channelType || "TEXT"]}
          </span>
        )}
        {type === "conversation" && (
          <UserAvatar src={imageUrl} className="h-7 w-7 md:h-7 md:w-7 mr-2 flex-shrink-0" />
        )}
        <p className="font-semibold text-sm text-discord-text-header truncate">
          {name}
        </p>
      </div>

      {/* Right-side actions */}
      <div className="flex items-center gap-x-2 flex-shrink-0">
        {/* Message search — client island, communicates query via URL search param
            or state lifted through ChatMessages via the socket layer */}
        {type === "channel" && (
          <ChatSearchBar channelName={name} />
        )}

        {type === "channel" && channelId && (
          <CatchMeUpButton channelId={channelId} name={name} />
        )}
        <SocketIndicator />
      </div>
    </div>
  );
};
