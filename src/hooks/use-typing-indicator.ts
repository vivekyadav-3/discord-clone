"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useSocket } from "@/components/providers/socket-provider";

interface TypingUser {
  name: string;
  profileId: string;
}

interface UseTypingIndicatorProps {
  channelId: string;
  profileId: string;
  profileName: string;
}

// Debounce time in ms before we emit "stopped typing"
const TYPING_TIMEOUT = 3000;

export const useTypingIndicator = ({
  channelId,
  profileId,
  profileName,
}: UseTypingIndicatorProps) => {
  const { socket } = useSocket();
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isTypingRef = useRef(false);

  const emitTyping = useCallback(() => {
    if (!socket || !channelId) return;

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit("typing:start", { channelId, profileId, name: profileName });
    }

    // Reset the stop-typing timer on every keystroke
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      isTypingRef.current = false;
      socket.emit("typing:stop", { channelId, profileId });
    }, TYPING_TIMEOUT);
  }, [socket, channelId, profileId, profileName]);

  const stopTyping = useCallback(() => {
    if (!socket || !isTypingRef.current) return;
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    isTypingRef.current = false;
    socket.emit("typing:stop", { channelId, profileId });
  }, [socket, channelId, profileId]);

  useEffect(() => {
    if (!socket) return;

    const handleTypingStart = (data: TypingUser) => {
      if (data.profileId === profileId) return;
      setTypingUsers((prev) => {
        if (prev.find((u) => u.profileId === data.profileId)) return prev;
        return [...prev, data];
      });
    };

    const handleTypingStop = (data: { profileId: string }) => {
      setTypingUsers((prev) => prev.filter((u) => u.profileId !== data.profileId));
    };

    socket.on(`typing:${channelId}:start`, handleTypingStart);
    socket.on(`typing:${channelId}:stop`, handleTypingStop);

    return () => {
      socket.off(`typing:${channelId}:start`, handleTypingStart);
      socket.off(`typing:${channelId}:stop`, handleTypingStop);
    };
  }, [socket, channelId, profileId]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  return { typingUsers, emitTyping, stopTyping };
};
