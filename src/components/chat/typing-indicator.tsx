"use client";

import { cn } from "@/lib/utils";

interface TypingIndicatorProps {
  typingUsers: { name: string; profileId: string }[];
}

export const TypingIndicator = ({ typingUsers }: TypingIndicatorProps) => {
  if (typingUsers.length === 0) return null;

  const label =
    typingUsers.length === 1
      ? `${typingUsers[0].name} is typing`
      : typingUsers.length === 2
      ? `${typingUsers[0].name} and ${typingUsers[1].name} are typing`
      : `${typingUsers[0].name} and ${typingUsers.length - 1} others are typing`;

  return (
    <div className="flex items-center gap-x-2 px-6 pb-2 h-6 min-h-[24px]">
      {/* Animated dots */}
      <div className="flex items-end gap-x-0.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1.5 w-1.5 rounded-full bg-discord-text-muted typing-dot"
            style={{ animationDelay: `${i * 0.16}s` }}
          />
        ))}
      </div>
      {/* Label */}
      <span className="text-xs text-discord-text-muted italic">
        <span className="font-semibold not-italic text-discord-text-normal">
          {typingUsers.slice(0, 2).map((u, i) => (
            <span key={u.profileId}>
              {i > 0 && " and "}
              {u.name}
            </span>
          ))}
          {typingUsers.length > 2 && ` and ${typingUsers.length - 2} others`}
        </span>{" "}
        {typingUsers.length === 1 ? "is" : "are"} typing...
      </span>
    </div>
  );
};
