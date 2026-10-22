import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { prepareBuilding } from "../src/components/condo3d/building/overview-batches";

test("batched The Room preserves geometry, floor movement and selected-room raycasts", async () => {
  const folder = "artifacts/condo-models/2026-10-02-v2/the-room-sukhumvit-38";
  const bytes = await readFile(`${folder}/models/building_a.glb`);
  const { scene: original } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
  const lines = (await readFile(`${folder}/manifests/node_mapping.csv`, "utf8")).trim().split(/\r?\n/).slice(1);
  const mappings = lines.map(line => line.split(",")).filter(row => row[0] === "models/building_a.glb").map(row => ({ nodeName: row[1], floorId: row[2] === "floor" ? row[4] : null, roomId: row[2] === "room" ? row[5] : null }));
  const prepared = prepareBuilding(original, mappings);
  assert.equal(prepared.batches.length, 26);
  const triangles = (mesh: THREE.Mesh) => (mesh.geometry.index?.count || mesh.geometry.getAttribute("position").count) / 3;
  for (const batch of prepared.batches) {
    assert.equal(batch.originals.reduce((n,m) => n + triangles(m),0), batch.overview.reduce((n,m) => n + triangles(m),0));
    assert.ok(batch.originals.every(m => !m.visible));
    assert.ok(batch.overview.every(m => m.visible));
  }
  prepared.selectFloor("10");
  const floor = prepared.scene.getObjectByName("Floor_10")!;
  const adjacent = prepared.scene.getObjectByName("Floor_09")!;
  const before = adjacent.position.clone();
  floor.position.x += 70;
  prepared.scene.updateMatrixWorld(true);
  const batch = prepared.batches.find(b => b.floor === floor)!;
  assert.ok(batch.originals.every(m => m.visible));
  assert.ok(batch.overview.every(m => !m.visible));
  for (const room of floor.children.filter(o => /^Room_\d+$/.test(o.name))) {
    const bounds = new THREE.Box3().setFromObject(room);
    const center = bounds.getCenter(new THREE.Vector3());
    const ray = new THREE.Raycaster(new THREE.Vector3(center.x, bounds.max.y + 10, center.z), new THREE.Vector3(0,-1,0));
    const hit = ray.intersectObject(prepared.scene,true)[0];
    let ancestor: THREE.Object3D | null = hit?.object || null;
    while (ancestor && !/^Room_\d+$/.test(ancestor.name)) ancestor = ancestor.parent;
    assert.equal(ancestor?.name, room.name);
  }
  assert.deepEqual(adjacent.position.toArray(), before.toArray());
  assert.equal(original.getObjectByName("Floor_10")!.position.x, 0);
  prepared.selectFloor();
  assert.ok(batch.originals.every(m => !m.visible));
  prepared.dispose();
});
