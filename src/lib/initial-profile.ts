import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/lib/db";

export const initialProfile = cache(async () => {
  const user = await currentUser();

  if (!user) {
    return (await auth()).redirectToSignIn();
  }

  const profile = await db.profile.findUnique({
    where: {
      userId: user.id
    }
  });

  if (profile) {
    return profile;
  }

  const newProfile = await db.profile.create({
    data: {
      userId: user.id,
      name: `${user.firstName} ${user.lastName}`,
      imageUrl: user.imageUrl,
      email: user.emailAddresses[0].emailAddress
    }
  });

  // Automatically join default servers if they exist
  const defaultServers = await db.server.findMany({
    where: {
      name: {
        in: ["Global Community", "Gaming Hub", "Coding Lounge"]
      }
    }
  });

  if (defaultServers.length > 0) {
    for (const server of defaultServers) {
      await db.member.create({
        data: {
          profileId: newProfile.id,
          serverId: server.id,
          role: "GUEST"
        }
      });
    }
  }

  return newProfile;
});
