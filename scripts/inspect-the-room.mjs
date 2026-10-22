import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
config({ path: '.env.local', quiet: true });
config({ path: '.env', quiet: true });
const db = new PrismaClient();
try {
  const project = await db.project.findUnique({
    where: { slug: 'the-sky-vertex-sukhumvit' },
    select: { id: true, name: true, buildings: { include: { floors: { include: { _count: { select: { rooms: true } } } } } }, _count: { select: { assets: true } } },
  });
  console.log(JSON.stringify(project, null, 2));
} finally { await db.$disconnect(); }
