"use client";

import { useSocket } from "@/components/providers/socket-provider";

export const SocketIndicator = () => {
  const { isConnected } = useSocket();

  return (
    <div className="flex items-center gap-x-1.5 px-2 py-1 rounded-full bg-discord-active/50 text-[11px] font-medium select-none badge-pop">
      {/* Animated dot */}
      <span
        className={`h-2 w-2 rounded-full flex-shrink-0 ${
          isConnected ? "bg-discord-positive pulse-dot" : "bg-yellow-500"
        }`}
      />
      <span className={isConnected ? "text-discord-positive" : "text-yellow-400"}>
        {isConnected ? "Live" : "Reconnecting"}
      </span>
    </div>
  );
};
