import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const folder = process.argv[2] || 'artifacts/condo-models/2026-10-02-v2/the-room-sukhumvit-38';
const base = 'http://127.0.0.1:3000';
const get = async url => { const response = await fetch(base + url); assert.equal(response.status, 200, url); return response; };
const project = await (await get('/api/projects/the-sky-vertex-sukhumvit')).json();
const receipt = JSON.parse(await readFile(`${folder}/website-import.json`, 'utf8'));
const [building] = project.buildings;
assert.equal(building.id, receipt.buildingId);
assert.equal(project.buildings.length, 1);
assert.equal(building.floors.length, 26);
assert.equal(project.roomCount, 241);
const rooms = building.floors.flatMap(f => f.rooms);
const assets = [building.modelAsset, ...building.floors.map(f => f.modelAsset)];
const nodes = new Map();
let checkedFiles = 0;
for (const [file, expected] of Object.entries(receipt.sourceFiles)) {
  const url = `${receipt.publicBase}/${file}`;
  const bytes = Buffer.from(await (await get(url)).arrayBuffer());
  assert.equal(bytes.length, expected.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expected.sha256, file);
  if (file.endsWith('.glb')) {
    const doc = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
    nodes.set(url, new Set(doc.nodes.map(n => n.name)));
  }
  checkedFiles++;
}
let checkedMappings = 0;
for (const asset of assets) {
  for (const m of asset.mappings) {
    assert.ok(nodes.get(asset.url).has(m.nodeName));
    assert.notEqual(Boolean(m.floorId), Boolean(m.roomId));
    if (m.floorId) assert.ok(building.floors.some(f => f.id === m.floorId));
    if (m.roomId) {
      const room = rooms.find(r => r.id === m.roomId);
      assert.ok(room);
      const floor = building.floors.find(f => f.id === room.floorId);
      const nodeFloor = m.nodeName.match(/^Room_(\d{2})\d{2}$/)?.[1];
      assert.equal(Number(nodeFloor), floor.floorNumber);
      if (asset.id !== building.modelAsset.id) assert.equal(asset.id, floor.modelAsset.id);
    }
    checkedMappings++;
  }
}
assert.equal(checkedMappings, 508);
for (const floor of building.floors) {
  assert.equal(building.modelAsset.mappings.filter(m => m.floorId === floor.id).length, 1);
  for (const room of floor.rooms) {
    assert.match(room.roomNumber, /^DEMO-/);
    assert.equal(building.modelAsset.mappings.filter(m => m.roomId === room.id).length, 1);
    assert.equal(floor.modelAsset.mappings.filter(m => m.roomId === room.id).length, 1);
    assert.equal(room.roomType.modelAsset.metadata.demonstration, true);
    assert.equal(room.roomType.gallery.length, 7);
  }
}
const report = { checkedAt: new Date().toISOString(), passed: true, buildings: 1, floors: 26, demonstrationRooms: rooms.length, mappings: checkedMappings, httpFilesWithMatchingHash: checkedFiles, scope: 'Actual public project API, DB IDs, per-asset node mappings, file HTTP responses and SHA-256 identity, interior and gallery links. Browser interaction reported separately.' };
await writeFile(`${folder}/website-integration-validation.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report));
