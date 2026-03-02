"use client";

import { Sparkles, Loader2 } from "lucide-react";
import { ActionTooltip } from "@/components/action-tooltip";
import { useModal } from "@/hooks/use-modal-store";

interface CatchMeUpButtonProps {
  channelId: string;
  name: string;
}

export const CatchMeUpButton = ({ channelId, name }: CatchMeUpButtonProps) => {
  const { onOpen } = useModal();

  return (
    <ActionTooltip label="AI: Catch Me Up" side="bottom">
      <button
        onClick={() => onOpen("catchMeUp", { channel: { id: channelId, name } })}
        className="flex items-center gap-x-1.5 px-2.5 py-1.5 rounded-md bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 hover:text-indigo-300 transition-all hover:scale-105 active:scale-95 text-xs font-medium border border-indigo-500/20 hover:border-indigo-500/40"
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span className="hidden sm:block">Catch Up</span>
      </button>
    </ActionTooltip>
  );
};
