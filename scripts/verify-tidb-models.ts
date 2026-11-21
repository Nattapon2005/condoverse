import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

async function main() {
  const projects = await db.project.findMany({
    include: {
      buildings: {
        include: {
          floors: {
            include: {
              rooms: true
            }
          }
        }
      },
      assets: true
    }
  });

  console.log(`\n=================== TIDB CLOUD DATABASE AUDIT ===================`);
  console.log(`Total Projects: ${projects.length}\n`);

  for (const p of projects) {
    const totalFloors = p.buildings.reduce((sum, b) => sum + b.floors.length, 0);
    const totalRooms = p.buildings.reduce((sum, b) => sum + b.floors.reduce((rSum, f) => rSum + f.rooms.length, 0), 0);
    const glbAssets = p.assets.filter(a => a.type === 'GLB');

    console.log(`[Project] ${p.name} (${p.slug})`);
    console.log(`  - Buildings (${p.buildings.length}): ${p.buildings.map(b => `${b.name} (${b.floorCount} fl)`).join(', ')}`);
    console.log(`  - Total Floors: ${totalFloors}, Total Rooms: ${totalRooms}`);
    console.log(`  - 3D GLB Models (${glbAssets.length}):`);
    for (const g of glbAssets.slice(0, 3)) {
      console.log(`      * ${g.name}: ${g.url}`);
    }
    if (glbAssets.length > 3) {
      console.log(`      * ... and ${glbAssets.length - 3} more GLB assets`);
    }
    console.log('');
  }
}

main().finally(() => db.$disconnect());

