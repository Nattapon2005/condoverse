import { PrismaClient } from '@prisma/client';
import fs from 'node:fs';
import readline from 'node:readline';
import { execSync } from 'node:child_process';
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });
config({ path: '.env', quiet: true });

const db = new PrismaClient();

const tableColumns: Record<string, string[]> = {
  asset: [
    'id', 'name', 'type', 'url', 'metadata', 'projectId', 'createdAt', 'updatedAt'
  ],
  booking: [
    'id', 'userId', 'roomId', 'price', 'status', 'activeRoomId', 'phone', 'notes', 'createdAt', 'updatedAt'
  ],
  building: [
    'id', 'projectId', 'name', 'slug', 'description', 'floorCount', 'modelAssetId', 'status', 'createdAt', 'updatedAt'
  ],
  condosubmission: [
    'id', 'ownerId', 'projectName', 'description', 'addressLine', 'subdistrict', 'district', 'province',
    'postalCode', 'country', 'latitude', 'longitude', 'startingPrice', 'contactName', 'contactPhone',
    'status', 'reviewNote', 'reviewerId', 'reviewedAt', 'projectId', 'createdAt', 'updatedAt'
  ],
  favorite: [
    'id', 'userId', 'projectId', 'roomId', 'createdAt'
  ],
  floor: [
    'id', 'buildingId', 'floorNumber', 'name', 'modelAssetId', 'createdAt', 'updatedAt'
  ],
  modelmapping: [
    'id', 'assetId', 'nodeName', 'floorId', 'roomId'
  ],
  project: [
    'id', 'name', 'slug', 'description', 'address', 'district', 'province', 'country',
    'latitude', 'longitude', 'startingPrice', 'coverImage', 'gallery', 'amenities', 'sequence',
    'status', 'published', 'createdAt', 'updatedAt'
  ],
  ratelimit: [
    'key', 'count', 'expiresAt'
  ],
  recentview: [
    'id', 'userId', 'projectId', 'roomId', 'viewedAt'
  ],
  room: [
    'id', 'floorId', 'roomTypeId', 'roomNumber', 'price', 'status', 'direction', 'viewDescription',
    'published', 'gallery', 'panoramas', 'createdAt', 'updatedAt'
  ],
  roomtype: [
    'id', 'name', 'description', 'bedrooms', 'bathrooms', 'sizeSqm', 'modelAssetId',
    'floorPlanAssetId', 'gallery', 'hotspots', 'createdAt', 'updatedAt'
  ],
  user: [
    'id', 'name', 'email', 'passwordHash', 'phone', 'role', 'createdAt', 'updatedAt'
  ]
};

async function main() {
  console.log('--- RESTORING CUSTOM BLENDER CONDO DATABASE TO TIDB CLOUD ---');
  
  await db.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 0;');

  const tablesToClear = [
    'modelmapping', 'room', 'floor', 'building', 'asset', 'roomtype',
    'project', 'booking', 'condosubmission', 'favorite', 'recentview', 'ratelimit', 'user'
  ];

  for (const table of tablesToClear) {
    try {
      await db.$executeRawUnsafe(`TRUNCATE TABLE \`${table}\`;`);
      console.log(`Cleared table: ${table}`);
    } catch (e: any) {
      console.log(`Truncate ${table} error (ignoring):`, e.message);
    }
  }

  const dumpPath = '.cache/database-backups/2026-10-11/before-acro-1791714642070.sql';
  const fileStream = fs.createReadStream(dumpPath);
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  let insertCount = 0;
  for await (const line of rl) {
    const match = line.match(/^INSERT INTO `([^`]+)` VALUES\s*(.+);$/);
    if (!match) continue;

    const tableName = match[1];
    const valuesPart = match[2];

    const columns = tableColumns[tableName];
    if (!columns) {
      console.log(`Skipping unmapped table: ${tableName}`);
      continue;
    }

    const colList = columns.map(c => `\`${c}\``).join(', ');
    const sql = `INSERT INTO \`${tableName}\` (${colList}) VALUES ${valuesPart};`;

    console.log(`Executing INSERT for table: ${tableName} (length: ${sql.length} chars)...`);
    await db.$executeRawUnsafe(sql);
    insertCount++;
  }

  await db.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 1;');
  console.log(`Successfully restored ${insertCount} table data dumps from backup!`);

  // Verify projects
  const restoredProjects = await db.project.findMany({
    select: { id: true, name: true, slug: true }
  });
  console.log('Restored projects in TiDB Cloud:', restoredProjects);
}

main()
  .catch(err => {
    console.error('Migration failed:', err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());

