import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MeshBVH, acceleratedRaycast } from "three-mesh-bvh";
import type { MappingData } from "@/lib/types";

export function accelerateMesh(mesh: THREE.Mesh) {
  const options = { indirect: true, maxLeafTris: 10 };
  if (!mesh.geometry.boundsTree) mesh.geometry.boundsTree = new MeshBVH(mesh.geometry, options);
  mesh.raycast = acceleratedRaycast;
}

function extractGroup(geometry: THREE.BufferGeometry, start: number, count: number) {
  const remap = new Map<number, number>();
  const vertices: number[] = [], indices: number[] = [];
  for (let i = start; i < start + count; i++) {
    const original = geometry.index ? geometry.index.getX(i) : i;
    let mapped = remap.get(original);
    if (mapped === undefined) { mapped = vertices.length; remap.set(original, mapped); vertices.push(original); }
    indices.push(mapped);
  }
  const part = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const values = new Float32Array(vertices.length * attribute.itemSize);
    vertices.forEach((original, index) => {
      for (let c = 0; c < attribute.itemSize; c++) values[index * attribute.itemSize + c] = attribute.getComponent(original, c);
    });
    part.setAttribute(name, new THREE.BufferAttribute(values, attribute.itemSize));
  }
  part.setIndex(indices);
  return part;
}

/** Draw the overview in floor/material batches; retain original room meshes for selection. */
export function prepareBuilding(source: THREE.Object3D, mappings: MappingData[]) {
  const scene = source.clone(true);
  const map = new Map(mappings.map(m => [m.nodeName, m]));
  const materials = new Map<string, THREE.Material>();
  const floorMeshes = new Map<THREE.Object3D, THREE.Mesh[]>();
  scene.updateMatrixWorld(true);
  scene.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    let ancestor: THREE.Object3D | null = object;
    let scope = "building", floor: THREE.Object3D | null = null;
    while (ancestor) {
      const target = map.get(ancestor.name);
      if (target?.roomId && scope === "building") scope = ancestor.name;
      if (target?.floorId) { floor = ancestor; if (scope === "building") scope = ancestor.name; break; }
      ancestor = ancestor.parent;
    }
    const clone = (original: THREE.Material) => {
      const key = `${scope}:${original.uuid}`;
      let material = materials.get(key);
      if (!material) {
        material = original.clone();
        material.userData.sourceMaterial = original.uuid;
        // Full optical transmission is costly across thousands of selectable facade panes.
        if (material instanceof THREE.MeshPhysicalMaterial) { material.transmission = 0; material.clearcoat = 0; }
        materials.set(key, material);
      }
      return material;
    };
    object.material = Array.isArray(object.material) ? object.material.map(clone) : clone(object.material);
    if (floor && !(floor instanceof THREE.Mesh)) {
      const meshes = floorMeshes.get(floor) || [];
      meshes.push(object); floorMeshes.set(floor, meshes);
    } else accelerateMesh(object);
  });
  const batches: { floor: THREE.Object3D; originals: THREE.Mesh[]; overview: THREE.Mesh[] }[] = [];
  for (const [floor, originals] of floorMeshes) {
    const parts = new Map<string, { material: THREE.Material; geometries: THREE.BufferGeometry[] }>();
    const inverse = floor.matrixWorld.clone().invert();
    for (const mesh of originals) {
      const materialList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const geometry = mesh.geometry;
      const groups = geometry.groups.length ? geometry.groups : [{ start: 0, count: geometry.index?.count || geometry.getAttribute("position").count, materialIndex: 0 }];
      for (const group of groups) {
        if (group.count === 0) continue;
        const material = materialList[group.materialIndex || 0];
        const signature = Object.keys(geometry.attributes).sort().join(",");
        const key = `${material.userData.sourceMaterial}:${signature}`;
        const part = extractGroup(geometry, group.start, group.count);
        part.applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
        const entry = parts.get(key) || { material, geometries: [] };
        entry.geometries.push(part); parts.set(key, entry);
      }
      accelerateMesh(mesh);
    }
    const overview: THREE.Mesh[] = [];
    for (const entry of parts.values()) {
      const geometry = mergeGeometries(entry.geometries, false);
      entry.geometries.forEach(g => g.dispose());
      if (!geometry) throw new Error(`Cannot batch ${floor.name}`);
      const material = entry.material.clone();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `${floor.name}_Overview_${overview.length}`;
      mesh.userData.overviewBatch = true;
      accelerateMesh(mesh);
      floor.add(mesh); overview.push(mesh);
    }
    batches.push({ floor, originals, overview });
  }
  function selectFloor(id?: string) {
    for (const entry of batches) {
      const selected = map.get(entry.floor.name)?.floorId === id;
      for (const mesh of entry.originals) { mesh.visible = selected; mesh.raycast = selected ? acceleratedRaycast : () => {}; }
      for (const mesh of entry.overview) { mesh.visible = !selected; mesh.raycast = selected ? () => {} : acceleratedRaycast; }
    }
  }
  selectFloor();
  function dispose() {
    materials.forEach(m => m.dispose());
    for (const entry of batches) for (const mesh of entry.overview) {
      mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose();
    }
  }
  return { scene, selectFloor, dispose, batches };
}
