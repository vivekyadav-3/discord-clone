import { redirect } from "next/navigation";
import Link from "next/link";
import { Hash, Mic, Video, ShieldAlert, ShieldCheck } from "lucide-react";

import { ScrollArea } from "@/components/ui/scroll-area";
import { ServerHeader } from "./server-header";
import { ServerSection } from "./server-section";
import { ServerSearch } from "./server-search";
import { ChannelItem } from "./channel-item";
import { UserProfile } from "@/components/navigation/user-profile";
import { initialProfile } from "@/lib/initial-profile";
import { db } from "@/lib/db";
import { CommandPalette } from "@/components/command-palette";

const iconMap = {
  TEXT: <Hash className="mr-2 h-4 w-4" />,
  AUDIO: <Mic className="mr-2 h-4 w-4" />,
  VIDEO: <Video className="mr-2 h-4 w-4" />,
};

const roleIconMap = {
  GUEST: null,
  MODERATOR: <ShieldCheck className="h-4 w-4 mr-2 text-indigo-500" />,
  ADMIN: <ShieldAlert className="h-4 w-4 mr-2 text-rose-500" />,
};

interface ServerSidebarProps {
  serverId: string;
}

export const ServerSidebar = async ({ serverId }: ServerSidebarProps) => {
  const profile = await initialProfile();

  const server = await db.server.findUnique({
    where: { id: serverId },
    include: {
      channels: { orderBy: { createdAt: "asc" } },
      members: { include: { profile: true }, orderBy: { role: "asc" } },
    },
  });

  const textChannels = server?.channels.filter((c: any) => c.type === "TEXT");
  const audioChannels = server?.channels.filter((c: any) => c.type === "AUDIO");
  const videoChannels = server?.channels.filter((c: any) => c.type === "VIDEO");
  const members = server?.members.filter((m: any) => m.profileId !== profile.id);

  if (!server) return redirect("/");

  const role = server.members.find((m: any) => m.profileId === profile.id)?.role;

  return (
    <div className="flex flex-col h-full text-primary w-full bg-discord-channel">
      <ServerHeader server={server} role={role} />

      <ScrollArea className="flex-1 px-2">
        {/* Search bar */}
        <div className="mt-2 mb-1">
          <ServerSearch
            data={[
              {
                label: "Text Channels",
                type: "channel",
                data: textChannels?.map((c: any) => ({ id: c.id, name: c.name, icon: iconMap[c.type as keyof typeof iconMap] })),
              },
              {
                label: "Voice Channels",
                type: "channel",
                data: audioChannels?.map((c: any) => ({ id: c.id, name: c.name, icon: iconMap[c.type as keyof typeof iconMap] })),
              },
              {
                label: "Video Channels",
                type: "channel",
                data: videoChannels?.map((c: any) => ({ id: c.id, name: c.name, icon: iconMap[c.type as keyof typeof iconMap] })),
              },
              {
                label: "Members",
                type: "member",
                data: members?.map((m: any) => ({ id: m.id, name: m.profile.name, icon: roleIconMap[m.role as keyof typeof roleIconMap] })),
              },
            ]}
          />
        </div>

        {/* Divider */}
        <div className="h-[1px] bg-discord-active/30 mx-1 my-2" />

        {/* TEXT CHANNELS */}
        {!!textChannels?.length && (
          <div className="mb-1">
            <ServerSection sectionType="channels" channelType="TEXT" role={role} label="Text Channels" server={server} />
            <div className="space-y-0.5">
              {textChannels.map((channel: any) => (
                <ChannelItem
                  key={channel.id}
                  channel={channel}
                  serverId={serverId}
                  role={role}
                />
              ))}
            </div>
          </div>
        )}

        {/* VOICE CHANNELS */}
        {!!audioChannels?.length && (
          <div className="mb-1">
            <ServerSection sectionType="channels" channelType="AUDIO" role={role} label="Voice Channels" server={server} />
            <div className="space-y-0.5">
              {audioChannels.map((channel: any) => (
                <ChannelItem
                  key={channel.id}
                  channel={channel}
                  serverId={serverId}
                  role={role}
                />
              ))}
            </div>
          </div>
        )}

        {/* VIDEO CHANNELS */}
        {!!videoChannels?.length && (
          <div className="mb-1">
            <ServerSection sectionType="channels" channelType="VIDEO" role={role} label="Video Channels" server={server} />
            <div className="space-y-0.5">
              {videoChannels.map((channel: any) => (
                <ChannelItem
                  key={channel.id}
                  channel={channel}
                  serverId={serverId}
                  role={role}
                />
              ))}
            </div>
          </div>
        )}

        {/* MEMBERS */}
        {!!members?.length && (
          <div className="mb-2">
            <ServerSection sectionType="members" role={role} label="Members" server={server} />
            <div className="space-y-0.5">
              {members.map((member: any) => (
                <div
                  key={member.id}
                  className="flex items-center gap-x-2 px-2 py-1.5 rounded-md hover:bg-discord-hover group transition-colors cursor-pointer"
                >
                  <div className="relative">
                    <img
                      src={member.profile.imageUrl}
                      alt={member.profile.name}
                      className="h-7 w-7 rounded-full object-cover"
                    />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <p className="line-clamp-1 text-sm font-medium text-discord-text-muted group-hover:text-discord-text-normal transition-colors">
                      {member.profile.name}
                    </p>
                  </div>
                  <span className="ml-auto">
                    {roleIconMap[member.role as keyof typeof roleIconMap]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Bottom padding */}
        <div className="h-4" />
      </ScrollArea>

      <UserProfile profile={profile} />

      {/* Command palette — mounted here so Cmd+K works anywhere in the server */}
      <CommandPalette
        items={[
          ...(textChannels?.map((c: any) => ({
            id:          c.id,
            name:        c.name,
            type:        "channel" as const,
            channelType: "TEXT",
            href:        `/servers/${serverId}/channels/${c.id}`,
          })) ?? []),
          ...(audioChannels?.map((c: any) => ({
            id:          c.id,
            name:        c.name,
            type:        "channel" as const,
            channelType: "AUDIO",
            href:        `/servers/${serverId}/channels/${c.id}`,
          })) ?? []),
          ...(videoChannels?.map((c: any) => ({
            id:          c.id,
            name:        c.name,
            type:        "channel" as const,
            channelType: "VIDEO",
            href:        `/servers/${serverId}/channels/${c.id}`,
          })) ?? []),
          ...(members?.map((m: any) => ({
            id:   m.id,
            name: m.profile.name,
            type: "member" as const,
            href: `/servers/${serverId}/conversations/${m.id}`,
          })) ?? []),
        ]}
      />
    </div>
  );
};
