const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const channels = await prisma.channel.findMany();
  console.log("Channels:", channels.map(c => ({ id: c.id, name: c.name })));
  await prisma.$disconnect();
}
main();
