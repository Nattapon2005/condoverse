/** Additive import for this reviewed asset set. Default is a read-only plan. */
import { config } from "dotenv";
import { Prisma, PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { parseModel } from "../src/lib/models";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });
const db = new PrismaClient();
const source = "artifacts/condo-models/2026-10-02-v2/the-room-sukhumvit-38";
const publicBase = "/models/the-room-sukhumvit-38/2026-10-02-v2";
const slug = "the-sky-vertex-sukhumvit";
const prefix = "demo-the-room-v2";
type Row = { asset_file: string; node_name: string; target_type: string; building_code: string; floor_label: string; room_number: string };

async function main() {
  const manifest = JSON.parse(await readFile(`${source}/manifests/model_manifest.json`, "utf8"));
  const [header, ...lines] = (await readFile(`${source}/manifests/node_mapping.csv`, "utf8")).trim().split(/\r?\n/);
  const columns = header.split(",");
  const rows = lines.map(line => Object.fromEntries(line.split(",").map((value, i) => [columns[i], value])) as Row);
  const media: { path: string; type: string }[] = JSON.parse(await readFile(`${source}/manifests/room_media.json`, "utf8"));
  assert.equal(manifest.code, "the-room-sukhumvit-38");
  assert.equal(manifest.accuracy, "PHOTO_GUIDED_DEMONSTRATION");
  assert.equal(manifest.floors.length, 26);
  const floorRows = rows.filter(r => r.target_type === "floor");
  const roomRows = rows.filter(r => r.target_type === "room" && r.asset_file === "models/building_a.glb");
  assert.equal(floorRows.length, 26);
  assert.equal(roomRows.length, 241);
  assert.ok(roomRows.every(r => /^DEMO-\d{2}-\d{2}$/.test(r.room_number)));
  const files = [...new Set([...rows.map(r => r.asset_file), ...manifest.floors.map((f: { label: string }) => `models/floors/a_floor_${f.label}.glb`), manifest.room_types[0].model, ...media.map(m => m.path)])] as string[];
  const prepared = new Map<string, { bytes: Buffer; nodes: string[]; sha256: string }>();
  for (const file of files) {
    assert.ok(!file.includes("..") && !path.isAbsolute(file));
    const bytes = await readFile(path.join(source, file));
    const nodes = file.endsWith(".glb") ? parseModel(bytes, "glb") : [];
    for (const row of rows.filter(r => r.asset_file === file)) assert.ok(nodes.includes(row.node_name), `Missing node ${row.node_name}`);
    prepared.set(file, { bytes, nodes, sha256: createHash("sha256").update(bytes).digest("hex") });
  }
  const project = await db.project.findUniqueOrThrow({ where: { slug }, include: { buildings: { include: { floors: { include: { rooms: true } } } }, assets: { include: { mappings: true } } } });
  const existing = project.buildings.find(b => b.id === `${prefix}-building-a`);
  // Never infer identity from room numbers or overwrite an existing inventory.
  assert.ok(project.buildings.length === 0 || (existing && project.buildings.length === 1), "Project contains a different inventory; reconcile it explicitly before import.");
  if (existing) {
    assert.equal(existing.floors.length, 26);
    assert.equal(existing.floors.flatMap(f => f.rooms).length, 241);
    console.log(JSON.stringify({ status: "already-imported", buildingId: existing.id, message: "No existing records or files changed. Run the integration validation." }));
    return;
  }
  const plan = { project: project.name, slug, buildings: 1, floors: 26, illustrativeRooms: 241, mappings: rows.length, files: files.length, apply: process.argv.includes("--apply") };
  console.log(JSON.stringify(plan));
  if (!plan.apply) return;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backup = `.cache/the-room-integration/${stamp}`;
  await mkdir(backup, { recursive: true });
  await writeFile(`${backup}/before.json`, JSON.stringify(project, null, 2));
  // Copy into a versioned directory; refuse to overwrite differing public assets.
  for (const [file, item] of prepared) {
    const destination = `public${publicBase}/${file}`;
    let current: Buffer | undefined;
    try { current = await readFile(destination); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    if (current) assert.ok(current.equals(item.bytes), `Public asset differs: ${destination}`);
    else {
      await mkdir(path.dirname(destination), { recursive: true });
      await copyFile(path.join(source, file), destination);
    }
  }
  const floorId = (label: string) => `${prefix}-floor-${label}`;
  const roomId = (number: string) => `${prefix}-${number.toLowerCase()}`;
  const assetId = (file: string) => `${prefix}-asset-${createHash("sha256").update(file).digest("hex").slice(0, 16)}`;
  const roomType = manifest.room_types[0];
  await db.$transaction(async tx => {
    assert.equal(await tx.building.count({ where: { projectId: project.id } }), 0, "Inventory changed after preflight");
    for (const [file, item] of prepared) {
      await tx.asset.create({ data: {
        id: assetId(file), projectId: project.id, name: `The Room demo v2 · ${path.basename(file)}`,
        type: file.endsWith(".glb") ? "GLB" : "IMAGE", url: `${publicBase}/${file}`,
        metadata: { demonstration: true, version: manifest.version, source: `${source}/${file}`, sha256: item.sha256, bytes: item.bytes.length, nodes: item.nodes,
          ...(file === roomType.model ? { walkStart: [0, 1.6, 0], floorY: 0 } : {}) },
      } });
    }
    await tx.building.create({ data: { id: `${prefix}-building-a`, projectId: project.id, slug: "building-a-demo-v2", name: "Building A", floorCount: 26, description: "Photo-guided demonstration. Floor boundaries, unit numbers and interior are illustrative; not verified sale inventory.", modelAssetId: assetId("models/building_a.glb") } });
    await tx.roomType.create({ data: { id: `${prefix}-type-a`, name: "Type A · illustrative interior", description: "Illustrative 3D visualization: a shared 80 m² interior with 15 m² balcony. This sample is not the verified layout or area of the selected unit. Images are renders; prices and availability are for demonstration.", bedrooms: roomType.bedrooms, bathrooms: roomType.bathrooms, sizeSqm: roomType.sizeSqm, modelAssetId: assetId(roomType.model), gallery: media.map(m => `${publicBase}/${m.path}`), hotspots: roomType.hotspots } });
    for (const f of manifest.floors) {
      await tx.floor.create({ data: { id: floorId(f.label), buildingId: `${prefix}-building-a`, floorNumber: Number(f.label), name: `Floor ${f.label}`, modelAssetId: assetId(`models/floors/a_floor_${f.label}.glb`) } });
    }
    await tx.room.createMany({ data: roomRows.map(r => ({ id: roomId(r.room_number), floorId: floorId(r.floor_label), roomTypeId: `${prefix}-type-a`, roomNumber: r.room_number, price: project.startingPrice, status: "AVAILABLE" as const, direction: "Unknown", viewDescription: "Demonstration unit — unverified layout, orientation, price and availability. Shared illustrative interior.", published: true })) });
    await tx.modelMapping.createMany({ data: rows.map(r => ({ assetId: assetId(r.asset_file), nodeName: r.node_name, floorId: r.target_type === "floor" ? floorId(r.floor_label) : null, roomId: r.target_type === "room" ? roomId(r.room_number) : null })) });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 60000 });
  const receipt = { ...plan, appliedAt: new Date().toISOString(), backup: `${backup}/before.json`, publicBase, buildingId: `${prefix}-building-a`, sourceFiles: Object.fromEntries([...prepared].map(([f, p]) => [f, { bytes: p.bytes.length, sha256: p.sha256 }])) };
  await writeFile(`${source}/website-import.json`, JSON.stringify(receipt, null, 2));
  console.log(JSON.stringify({ status: "imported", backup, receipt: `${source}/website-import.json` }));
}
main().finally(() => db.$disconnect()).catch(error => { console.error(error.message); process.exitCode = 1; });
