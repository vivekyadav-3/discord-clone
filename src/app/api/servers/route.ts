import { v4 as uuidv4 } from "uuid";
import { NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";

import { db } from "@/lib/db";
import { MemberRole } from "@prisma/client";
import { checkRateLimit, LIMITERS, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const { name, imageUrl } = await req.json();
    const user = await currentUser();

    if (!user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const profile = await db.profile.findUnique({
      where: { userId: user.id }
    });

    if (!profile) {
      return new NextResponse("Profile not found", { status: 404 });
    }

    // Rate limit: 5 new servers per hour per user.
    // Prevents server-spam and invite-link farming.
    const rl = await checkRateLimit(LIMITERS.SERVER_CREATE, profile.id);
    if (!rl.allowed) return rateLimitResponse(rl);

    const server = await db.server.create({
      data: {
        profileId: profile.id,
        name,
        imageUrl,
        inviteCode: uuidv4(),
        channels: {
          create: [
            { name: "general", profileId: profile.id }
          ]
        },
        members: {
          create: [
            { profileId: profile.id, role: MemberRole.ADMIN }
          ]
        }
      }
    });

    return NextResponse.json(server);
  } catch (error) {
    console.error("[SERVERS_POST]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
