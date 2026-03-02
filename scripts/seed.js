const { PrismaClient } = require("@prisma/client");
const { v4: uuidv4 } = require("uuid");

const db = new PrismaClient();

async function main() {
  console.log("Seeding default servers...");

  // Find the first user profile to assign as the creator of the community servers
  const profile = await db.profile.findFirst();

  if (!profile) {
    console.log("No profile found. Please log in first so we can assign default servers to you.");
    return;
  }

  const defaultServers = [
    {
      name: "Global Community",
      imageUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Global&backgroundColor=5865f2&textColor=ffffff",
    },
    {
      name: "Gaming Hub",
      imageUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Gaming&backgroundColor=f23f42&textColor=ffffff",
    },
    {
      name: "Coding Lounge",
      imageUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Coding&backgroundColor=23a559&textColor=ffffff",
    }
  ];

  for (const s of defaultServers) {
    // Check if it already exists
    const existing = await db.server.findFirst({
      where: { name: s.name }
    });

    if (existing) {
      console.log(`Server '${s.name}' already exists. Skipping.`);
      continue;
    }

    const server = await db.server.create({
      data: {
        profileId: profile.id,
        name: s.name,
        imageUrl: s.imageUrl,
        inviteCode: uuidv4(),
        channels: {
          create: [
            { name: "general", profileId: profile.id },
            { name: "announcements", profileId: profile.id },
            { name: "voice-chat", type: "AUDIO", profileId: profile.id }
          ]
        },
        members: {
          create: [
            { profileId: profile.id, role: "ADMIN" }
          ]
        }
      }
    });
    console.log(`Created default server: ${server.name}`);
  }

  console.log("Seeding complete!");
}

main()
  .catch(e => console.error(e))
  .finally(() => db.$disconnect());
