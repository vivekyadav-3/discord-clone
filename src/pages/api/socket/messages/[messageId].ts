import { NextApiRequest } from "next";
import { MemberRole } from "@prisma/client";

import { NextApiResponseServerIo } from "@/types";
import { currentProfilePages } from "@/lib/current-profile-pages";
import { db } from "@/lib/db";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponseServerIo,
) {
  if (req.method !== "DELETE" && req.method !== "PATCH") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const profile = await currentProfilePages(req);

    if (!profile) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { messageId } = req.query;
    const { serverId, channelId } = req.query;

    if (!serverId)   return res.status(400).json({ error: "Server ID missing" });
    if (!channelId)  return res.status(400).json({ error: "Channel ID missing" });
    if (!messageId)  return res.status(400).json({ error: "Message ID missing" });

    // Load the server and verify the requesting user is a member
    const server = await db.server.findFirst({
      where: {
        id:      serverId as string,
        members: { some: { profileId: profile.id } },
      },
      include: { members: true },
    });

    if (!server) return res.status(404).json({ error: "Server not found" });

    const member = server.members.find((m) => m.profileId === profile.id);
    if (!member) return res.status(404).json({ error: "Member not found" });

    // Fetch the message and verify it belongs to this channel
    const message = await db.message.findFirst({
      where: {
        id:        messageId as string,
        channelId: channelId as string,
      },
      include: {
        member: { include: { profile: true } },
      },
    });

    if (!message || message.deleted) {
      return res.status(404).json({ error: "Message not found" });
    }

    // ── PERMISSION CHECK ───────────────────────────────────────────────────
    const isOwner    = message.memberId === member.id;
    const isPrivileged =
      member.role === MemberRole.ADMIN ||
      member.role === MemberRole.MODERATOR;

    if (req.method === "DELETE") {
      // You can delete your own message at any time.
      // ADMIN and MODERATOR can delete anyone's message in their server.
      if (!isOwner && !isPrivileged) {
        return res.status(403).json({ error: "You cannot delete this message" });
      }

      // Soft delete — marks deleted:true, preserves the record for audit history
      const deleted = await db.message.update({
        where: { id: messageId as string },
        data:  { 
          deleted: true,
          content: "This message has been deleted.",
          fileUrl: null,
        },
        include: {
          member: { include: { profile: true } },
        },
      });

      // Broadcast the updated message object to all clients in the channel.
      const updateKey = `chat:${channelId}:messages:update`;
      res?.socket?.server?.io?.emit(updateKey, deleted);

      return res.status(200).json(deleted);
    }
    
    if (req.method === "PATCH") {
      const { pinned, content } = req.body;
      
      const updateData: any = {};
      
      if (pinned !== undefined) {
        // Anyone in the channel can pin (or you can restrict to privileged)
        updateData.pinned = pinned;
      }
      
      if (content !== undefined) {
        // Only the message owner can edit the content
        if (!isOwner) {
          return res.status(403).json({ error: "Only the author can edit this message" });
        }
        
        // Validation (same as create)
        const trimmed = content.trim();
        if (!trimmed) return res.status(400).json({ error: "Content missing" });
        if (trimmed.length > 2000) return res.status(400).json({ error: "Message too long" });
        
        updateData.content = trimmed;
      }

      // If nothing to update, just return
      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({ error: "No update provided" });
      }

      const updated = await db.message.update({
        where: { id: messageId as string },
        data: updateData,
        include: {
          member: { include: { profile: true } },
        },
      });
      
      const updateKey = `chat:${channelId}:messages:update`;
      res?.socket?.server?.io?.emit(updateKey, updated);
      
      return res.status(200).json(updated);
    }

  } catch (error) {
    console.error("[MESSAGE_UPDATE/DELETE]", error);
    return res.status(500).json({ error: "Internal error" });
  }
}
