import { redirect } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { NavigationAction } from "./navigation-action";
import { NavigationItem } from "./navigation-item";
import { currentProfile } from "@/lib/current-profile";
import { db } from "@/lib/db";

export const NavigationSidebar = async () => {
  const profile = await currentProfile();

  if (!profile) {
    return redirect("/");
  }

  const servers = await db.server.findMany({
    where: {
      members: {
        some: { profileId: profile.id },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="flex flex-col items-center h-full w-full bg-discord-server py-3 gap-y-2 discord-scrollbar overflow-y-auto overflow-x-hidden">
      {/* Add Server Button */}
      <NavigationAction />

      {/* Separator pill */}
      <div className="flex items-center justify-center">
        <div className="h-[2px] w-8 bg-discord-active/60 rounded-full" />
      </div>

      {/* Server list */}
      <ScrollArea className="flex-1 w-full">
        <div className="flex flex-col items-center gap-y-2 py-1">
          {servers.map((server) => (
            <NavigationItem
              key={server.id}
              id={server.id}
              name={server.name}
              imageUrl={server.imageUrl}
            />
          ))}
        </div>
      </ScrollArea>

      {/* Bottom separator */}
      {servers.length > 0 && (
        <div className="flex items-center justify-center">
          <div className="h-[2px] w-8 bg-discord-active/60 rounded-full" />
        </div>
      )}
    </div>
  );
};
