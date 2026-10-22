import * as THREE from "three";

const radius = 0.23;
const ray = new THREE.Raycaster();
/** Eye position in metres; inspect lower furniture as well as full-height walls. */
export function canWalkTo(position: THREE.Vector3, direction: THREE.Vector3, distance: number, meshes: THREE.Object3D[], floorY: number) {
  const side = new THREE.Vector3(-direction.z, 0, direction.x);
  for (const offset of [-radius, 0, radius]) {
    for (const height of [0.25, 0.8, 1.6]) {
      const origin = position.clone().addScaledVector(side, offset);
      origin.y = floorY + height;
      ray.set(origin, direction);
      ray.far = distance + radius;
      if (ray.intersectObjects(meshes, false).length) return false;
    }
  }
  // Keep the player on a floor even where the dollhouse has an open outer wall.
  const next = position.clone().addScaledVector(direction, distance + radius);
  next.y = floorY + 0.2;
  ray.set(next, new THREE.Vector3(0, -1, 0));
  ray.far = 0.4;
  return ray.intersectObjects(meshes, false).length > 0;
}

export function walkStart(bounds: THREE.Box3, metadata?: Record<string, unknown> | null) {
  const value = metadata?.walkStart;
  if (Array.isArray(value) && value.length === 3 && value.every(n => typeof n === "number" && Number.isFinite(n))) return new THREE.Vector3(value[0], value[1], value[2]);
  const center = bounds.getCenter(new THREE.Vector3());
  return new THREE.Vector3(center.x, bounds.min.y + 1.6, center.z + 1.5);
}
