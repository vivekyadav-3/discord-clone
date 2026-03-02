"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { ActionTooltip } from "@/components/action-tooltip";

interface NavigationItemProps {
  id: string;
  imageUrl: string;
  name: string;
}

export const NavigationItem = ({ id, imageUrl, name }: NavigationItemProps) => {
  const params = useParams();
  const router = useRouter();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => { setIsMounted(true); }, []);

  const isActive = isMounted && params?.serverId === id;

  return (
    <ActionTooltip side="right" align="center" label={name}>
      <button
        onClick={() => router.push(`/servers/${id}`)}
        className="group relative flex items-center"
      >
        {/* Active pill indicator */}
        <div
          className={cn(
            "absolute left-0 top-1/2 -translate-y-1/2 bg-discord-text-header rounded-r-full transition-all duration-200 w-[4px]",
            !isActive && "group-hover:h-[20px] h-[8px]",
            isActive && "h-[36px]"
          )}
        />

        {/* Server icon */}
        <div
          className={cn(
            "relative mx-3 h-[48px] w-[48px] rounded-[24px] group-hover:rounded-[16px] transition-all duration-300 overflow-hidden bg-discord-active flex items-center justify-center",
            isActive && "rounded-[16px] ring-2 ring-discord-brand shadow-lg",
            !isActive && "group-hover:shadow-md"
          )}
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={name}
              className="object-cover w-full h-full"
            />
          ) : (
            <span className="text-white font-bold text-lg">
              {name[0].toUpperCase()}
            </span>
          )}
        </div>
      </button>
    </ActionTooltip>
  );
};
