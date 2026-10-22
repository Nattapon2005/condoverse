/** Versioned asset upgrade. Read-only by default; preserves inventory/mapping IDs. */
import assert from 'node:assert/strict';
import path from 'node:path';
import { constants } from 'node:fs';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { config } from 'dotenv';
import { Prisma, PrismaClient } from '@prisma/client';
config({ path: '.env.local', quiet: true });
config({ path: '.env', quiet: true });
const db = new PrismaClient();
const apply = process.argv.includes('--apply');
const versionIndex = process.argv.indexOf('--version');
const version = versionIndex < 0 ? '2026-10-03-v4' : process.argv[versionIndex + 1];
assert.match(version ?? '', /^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/, 'Invalid delivery version');
const source = `artifacts/condo-models/${version}/the-room-sukhumvit-38`;
const oldSource = 'artifacts/condo-models/2026-10-02-v2/the-room-sukhumvit-38';
const publicBase = `/models/the-room-sukhumvit-38/${version}`;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const readJSON = async file => JSON.parse(await readFile(file, 'utf8'));
const asJSON = value => JSON.parse(JSON.stringify(value));

async function rollback(file) {
  const backup = await readJSON(file);
  assert.equal(backup.kind, 'the-room-asset-upgrade');
  console.log(JSON.stringify({ action: 'rollback', apply, assets: backup.updates.length, backup: file }));
  if (!apply) return;
  await db.$transaction(async tx => {
    for (const update of backup.updates) {
      const current = await tx.asset.findUniqueOrThrow({ where: { id: update.before.id } });
      assert.equal(current.url, update.after.url, 'Asset changed since promotion');
      assert.deepEqual(current.metadata, update.after.metadata, 'Asset metadata changed since promotion');
      const changed = await tx.asset.updateMany({ where: { id: current.id, updatedAt: current.updatedAt }, data: { url: update.before.url, metadata: update.before.metadata ?? Prisma.DbNull } });
      assert.equal(changed.count, 1);
    }
    for (const item of backup.galleryUpdates) {
      const current = await tx.roomType.findUniqueOrThrow({ where: { id: item.id } });
      assert.deepEqual(current.gallery, item.after, 'Gallery changed since promotion');
      const changed = await tx.roomType.updateMany({ where: { id: item.id, updatedAt: current.updatedAt }, data: { gallery: item.before ?? Prisma.DbNull } });
      assert.equal(changed.count, 1);
    }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 60000 });
  console.log(JSON.stringify({ status: 'rolled-back', publicFilesRetained: true }));
}

async function main() {
  const rollbackIndex = process.argv.indexOf('--rollback');
  if (rollbackIndex !== -1) return rollback(process.argv[rollbackIndex + 1]);
  const oldReceipt = await readJSON(`${oldSource}/website-import.json`);
  const manifest = await readJSON(`${source}/manifests/model_manifest.json`);
  const validation = await readJSON(`${source}/threejs-validation.json`);
  const blender = await readJSON(`${source}/blender-reimport-validation.json`);
  const preview = await readJSON(`${source}/website-preview/validation.json`);
  assert.equal(manifest.version, version);
  assert.equal(manifest.accuracy, 'PHOTO_GUIDED_DEMONSTRATION');
  assert.ok(validation.passed && validation.files === 29 && validation.topDownRaycasts === 723);
  assert.ok(blender.passed && preview.passed);
  assert.ok((await readFile(`${source}/manifests/node_mapping.csv`)).equals(await readFile(`${oldSource}/manifests/node_mapping.csv`)));
  const project = await db.project.findUniqueOrThrow({ where: { slug: oldReceipt.slug }, include: { buildings: { include: { floors: { include: { rooms: true } } } }, assets: { include: { mappings: true } } } });
  assert.equal(project.buildings.length, 1);
  assert.equal(project.buildings[0].id, oldReceipt.buildingId);
  const rooms = project.buildings[0].floors.flatMap(f => f.rooms);
  assert.equal(rooms.length, 241);
  assert.equal(project.buildings[0].floors.length, 26);
  const updates = [], files = {};
  let already = 0;
  for (const file of Object.keys(oldReceipt.sourceFiles)) {
    assert.ok(!file.includes('..') && !path.isAbsolute(file));
    const bytes = await readFile(`${source}/${file}`);
    const url = `${publicBase}/${file}`;
    const sha256 = hash(bytes);
    files[file] = { bytes: bytes.length, sha256 };
    const asset = project.assets.find(a => a.url === `${oldReceipt.publicBase}/${file}` || a.url === url);
    assert.ok(asset, `Missing expected asset ${file}`);
    let nodes = [];
    if (file.endsWith('.glb')) {
      assert.equal(bytes.readUInt32LE(0), 0x46546c67);
      assert.equal(bytes.readUInt32LE(8), bytes.length);
      const gltf = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
      nodes = gltf.nodes.map(n => n.name).filter(Boolean);
      assert.equal(new Set(nodes).size, nodes.length);
      for (const mapping of asset.mappings) assert.ok(nodes.includes(mapping.nodeName), `Missing mapping node ${mapping.nodeName}`);
    }
    if (asset.url === url) {
      assert.equal(asset.metadata?.sha256, sha256);
      already++;
      continue;
    }
    assert.equal(asset.metadata?.sha256, oldReceipt.sourceFiles[file].sha256, 'Asset changed since v2 import');
    const currentPublic = await readFile(`public${asset.url}`);
    assert.equal(hash(currentPublic), asset.metadata.sha256, 'Existing public file was edited');
    updates.push({ before: asset, after: { url, metadata: { ...asset.metadata, version, source: `${source}/${file}`, sha256, bytes: bytes.length, nodes } } });
  }
  if (already) {
    assert.equal(already, Object.keys(files).length, 'Partial/mixed promotion needs inspection');
    console.log(JSON.stringify({ status: 'already-promoted', version, files: already }));
    return;
  }
  assert.equal(updates.length, 35);
  assert.equal(updates.reduce((n, u) => n + u.before.mappings.length, 0), 508);
  const types = await db.roomType.findMany({ where: { id: { in: [...new Set(rooms.map(r => r.roomTypeId))] } } });
  const galleryUpdates = types.filter(t => Array.isArray(t.gallery)).map(t => ({ id: t.id, updatedAt: t.updatedAt, before: t.gallery, after: t.gallery.map(url => typeof url === 'string' && url.startsWith(oldReceipt.publicBase + '/') ? publicBase + url.slice(oldReceipt.publicBase.length) : url) })).filter(t => JSON.stringify(t.before) !== JSON.stringify(t.after));
  console.log(JSON.stringify({ status: 'preflight-passed', apply, version, assets: updates.length, mappings: 508, rooms: rooms.length, galleryUpdates: galleryUpdates.length }));
  if (!apply) return;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = `.cache/the-room-promotion/${stamp}`;
  await mkdir(backupDir, { recursive: true });
  const backupFile = `${backupDir}/before.json`;
  await writeFile(backupFile, JSON.stringify({ kind: 'the-room-asset-upgrade', createdAt: new Date().toISOString(), project, updates, galleryUpdates }, null, 2), { flag: 'wx' });
  for (const file of Object.keys(files)) {
    const destination = `public${publicBase}/${file}`;
    await mkdir(path.dirname(destination), { recursive: true });
    try { await copyFile(`${source}/${file}`, destination, constants.COPYFILE_EXCL); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
    assert.equal(hash(await readFile(destination)), files[file].sha256, `Destination differs: ${file}`);
  }
  await db.$transaction(async tx => {
    for (const update of updates) {
      const changed = await tx.asset.updateMany({ where: { id: update.before.id, url: update.before.url, updatedAt: update.before.updatedAt }, data: update.after });
      assert.equal(changed.count, 1, 'Concurrent asset change; transaction rolled back');
    }
    for (const item of galleryUpdates) {
      const changed = await tx.roomType.updateMany({ where: { id: item.id, updatedAt: item.updatedAt }, data: { gallery: item.after } });
      assert.equal(changed.count, 1, 'Concurrent room type change; transaction rolled back');
    }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 60000 });
  const currentRooms = await db.room.findMany({ where: { id: { in: rooms.map(r => r.id) } }, orderBy: { id: 'asc' } });
  const oldRooms = [...rooms].sort((a, b) => a.id.localeCompare(b.id));
  // This script issues no writes to Room, Floor, Building, Booking or Mapping.
  const inventoryUnchanged = JSON.stringify(asJSON(currentRooms)) === JSON.stringify(asJSON(oldRooms));
  const receipt = { ...oldReceipt, publicBase, sourceFiles: files, version, upgradedFrom: oldReceipt.publicBase, appliedAt: new Date().toISOString(), backup: backupFile, inventoryUnchanged, preservedIds: true };
  await writeFile(`${source}/website-import.json`, JSON.stringify(receipt, null, 2));
  console.log(JSON.stringify({ status: 'promoted', version, backup: backupFile, inventoryUnchanged, assets: updates.length }));
  assert.ok(inventoryUnchanged, 'Room records changed concurrently; inspect backup rather than undo user edits');
}
main().finally(() => db.$disconnect()).catch(error => { console.error(error.message); process.exitCode = 1; });
