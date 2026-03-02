"use client";

import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { ActionTooltip } from "@/components/action-tooltip";
import { useModal } from "@/hooks/use-modal-store";

export const NavigationAction = () => {
  const { onOpen } = useModal();

  return (
    <div>
      <ActionTooltip
        side="right"
        align="center"
        label="Add a server"
      >
        <button
          onClick={() => onOpen("createServer")}
          className="group flex items-center"
        >
        <div className={cn(
          "flex mx-3 h-[48px] w-[48px] rounded-[24px] group-hover:rounded-[16px] transition-all overflow-hidden items-center justify-center bg-discord-channel group-hover:bg-discord-positive"
        )}>
          <Plus
            className="group-hover:text-white transition text-discord-positive"
            size={25}
          />
        </div>
      </button>
      </ActionTooltip>
    </div>
  )
}
