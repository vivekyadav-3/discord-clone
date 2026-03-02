import { NextApiRequest } from "next";

import { NextApiResponseServerIo } from "@/types";
import { currentProfilePages } from "@/lib/current-profile-pages";
import { db } from "@/lib/db";
import { checkRateLimit, LIMITERS } from "@/lib/rate-limit";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponseServerIo,
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const profile = await currentProfilePages(req);
    const { content: rawContent, fileUrl } = req.body;
    const content = typeof rawContent === "string" ? rawContent.trim() : "";
    const { serverId, channelId } = req.query;

    if (!profile) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // Rate limit: same 30 messages / 10 s as the App Router handler.
    // Both routes must be protected independently — a client can hit either.
    const rl = await checkRateLimit(LIMITERS.MESSAGE, profile.id);
    if (!rl.allowed) {
      return res.status(429).json({
        error: "Too many messages",
        retryAfter: Math.ceil((rl.reset - Date.now()) / 1000),
      });
    }
    
    if (!serverId) {
      return res.status(400).json({ error: "Server ID missing" });
    }

    if (!channelId) {
      return res.status(400).json({ error: "Channel ID missing" });
    }

    // Same limits Discord enforces: non-blank and ≤ 2000 characters
    if (!content) {
      return res.status(400).json({ error: "Content missing" });
    }

    if (content.length > 2000) {
      return res.status(400).json({ error: "Message too long (max 2000 characters)" });
    }

    const server = await db.server.findFirst({
      where: {
        id: serverId as string,
        members: {
          some: {
            profileId: profile.id
          }
        }
      },
      include: {
        members: true,
      }
    });

    if (!server) {
      return res.status(404).json({ message: "Server not found" });
    }

    const member = server.members.find((member: any) => member.profileId === profile.id);

    if (!member) {
      return res.status(404).json({ message: "Member not found" });
    }

    const message = await db.message.create({
      data: {
        content,
        fileUrl,
        channelId: channelId as string,
        memberId: member.id,
      },
      include: {
        member: {
          include: {
            profile: true,
          }
        }
      }
    });

    const channelKey = `chat:${channelId}:messages`;

    res?.socket?.server?.io?.emit(channelKey, message);

    return res.status(200).json(message);

  } catch (error) {
    console.error("[MESSAGES_POST_SOCKET]", error);
    return res.status(500).json({ message: "Internal Error" });
  }
}
