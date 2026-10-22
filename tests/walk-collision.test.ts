import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { canWalkTo, walkStart } from "../src/components/condo3d/room/walk-collision";

test("The Room: free spawn, walking stops at the kitchen island and outer edge", async () => {
  const bytes = await readFile("public/models/the-room-sukhumvit-38/2026-10-02-v2/models/room-types/room_type_a.glb");
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
  gltf.scene.updateMatrixWorld(true);
  const meshes: THREE.Object3D[] = [];
  gltf.scene.traverse(o => { if (o instanceof THREE.Mesh) meshes.push(o); });
  const bounds = new THREE.Box3().setFromObject(gltf.scene);
  const start = walkStart(bounds, { walkStart: [0, 1.6, 0] });
  assert.equal(start.y, 1.6);
  assert.equal(canWalkTo(start, new THREE.Vector3(0, 0, -1), 0.1, meshes, 0), true);
  const position = start.clone();
  for (let i = 0; i < 100; i++) {
    const direction = new THREE.Vector3(0, 0, 1);
    if (canWalkTo(position, direction, 0.1, meshes, 0)) position.addScaledVector(direction, 0.1);
  }
  assert.ok(position.z > 0.4 && position.z < 1.1, `Stopped before low island: ${position.z}`);
  assert.equal(canWalkTo(new THREE.Vector3(-4.8, 1.6, 0), new THREE.Vector3(-1, 0, 0), 0.1, meshes, 0), false);
  assert.equal(canWalkTo(new THREE.Vector3(0, 1.6, 3.9), new THREE.Vector3(0, 0, 1), 0.1, meshes, 0), false);
});

test("invalid start metadata falls back to the existing viewer position", () => {
  const bounds = new THREE.Box3(new THREE.Vector3(-5, 0, -4), new THREE.Vector3(5, 3, 4));
  assert.deepEqual(walkStart(bounds, { walkStart: [NaN, 1, 2] }).toArray(), [0, 1.6, 1.5]);
});
