import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Seeds one org + one owner. Deliberately seeds ZERO installed modules —
 * a fresh Atlas is empty, and the empty state is a real state we ship.
 */
async function main() {
  const user = await prisma.user.upsert({
    where: { email: "tushar@atlasolutions.cl" },
    update: {},
    create: { email: "tushar@atlasolutions.cl", name: "Tushar" },
  });

  const org = await prisma.organization.upsert({
    where: { slug: "atlas-solutions" },
    update: {},
    create: { name: "Atlas Solutions", slug: "atlas-solutions" },
  });

  await prisma.membership.upsert({
    where: { userId_organizationId: { userId: user.id, organizationId: org.id } },
    update: { role: "OWNER" },
    create: { userId: user.id, organizationId: org.id, role: "OWNER" },
  });

  console.log(`Seeded ${org.name} with owner ${user.email}. No modules installed.`);
}

main().finally(() => prisma.$disconnect());
