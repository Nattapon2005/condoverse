import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { legacyProjects } from './legacy-projects.mjs';

const root = new URL('../', import.meta.url);
config({ path: fileURLToPath(new URL('.env.local', root)), quiet: true });
config({ path: fileURLToPath(new URL('.env', root)), quiet: true });
const projects = legacyProjects(readFileSync(new URL('condoverse.sql', root), 'utf8'));
if (!projects.length) throw new Error('No legacy projects found. Nothing imported.');
const db = new PrismaClient();
try {
  const existing = await db.project.findMany({ select: { id: true, slug: true, name: true, latitude: true, longitude: true } });
  const pending = projects.filter(project => {
    const match = existing.find(item => item.id === project.id || item.slug === project.slug || item.name === project.name);
    if (!match) return true;
    if (match.id !== project.id || match.latitude !== project.latitude || match.longitude !== project.longitude)
      throw new Error(`Existing project needs review: ${project.name}. No data overwritten.`);
    return false;
  });
  console.log(JSON.stringify({ mode: process.argv.includes('--apply') ? 'apply' : 'preview', existingProjects: existing.length,
    add: pending.map(({ name, slug, address, province, latitude, longitude, startingPrice }) => ({ name, slug, address, province, latitude, longitude, startingPrice })),
    skipped: projects.length - pending.length }, null, 2));
  if (process.argv.includes('--apply')) {
    await db.$transaction(pending.map(data => db.project.create({ data })));
    console.log(`Imported ${pending.length} projects; existing data preserved.`);
  }
} finally { await db.$disconnect(); }
