"use client";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import type { BuildingData, FloorData, RoomData, MappingData } from "@/lib/types";
import {money} from '@/lib/format';
import { prepareBuilding } from "./overview-batches";
const colors: Record<string, string> = {
  AVAILABLE: "#6f9989",
  RESERVED: "#c7a268",
  SOLD: "#b67f7b",
};
export default function BuildingModel({
  building,
  floor,
  room,
  onFloor,
  onRoom,
  onHover,
  onFrame,
}: {
  building: BuildingData;
  floor?: FloorData;
  room?: RoomData;
  onFloor: (id: string) => void;
  onRoom: (id: string) => void;
  onHover: (text: string) => void;
  onFrame: (target:[number,number,number],radius:number)=>void;
}) {
  const [hovered,setHovered]=useState<string|null>(null);
  const gltf = useGLTF(building.modelAsset!.url);
  const mappingKey = JSON.stringify(building.modelAsset!.mappings || []);
  const mappings = useMemo<MappingData[]>(() => JSON.parse(mappingKey), [mappingKey]);
  const prepared = useMemo(() => prepareBuilding(gltf.scene, mappings), [gltf.scene, mappings]);
  const scene = prepared.scene;
  const invalidate = useThree(state => state.invalidate);
  const reducedMotion = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  useEffect(() => { prepared.selectFloor(floor?.id); invalidate(); }, [prepared, floor?.id, invalidate]);
  const map = useMemo(
    () => new Map(mappings.map((m) => [m.nodeName, m])),
    [mappings],
  );
  const roomMap = useMemo(
    () =>
      new Map(building.floors.flatMap((f) => f.rooms).map((r) => [r.id, r])),
    [building],
  );
  const bounds = useMemo(() => new THREE.Box3().setFromObject(scene), [scene]);
  const size = bounds.getSize(new THREE.Vector3());
  const scale = 24 / Math.max(size.y, size.x, size.z, 1);
  const center = bounds.getCenter(new THREE.Vector3());
  const floorNodes = useMemo(() => {
    const nodes: { node: THREE.Object3D; origin: THREE.Vector3; id: string }[] =
      [];
    scene.traverse((o) => {
      const m = map.get(o.name);
      if (m?.floorId) {
        if (!o.userData.originalPosition) o.userData.originalPosition = o.position.clone();
        nodes.push({ node: o, origin: o.userData.originalPosition, id: m.floorId });
      }
    });
    return nodes;
  }, [scene, map]);
  useEffect(()=>{
    const node=floorNodes.find(n=>n.id===floor?.id);
    if(node){const box=new THREE.Box3().setFromObject(node.node).applyMatrix4(scene.matrixWorld.clone().invert());const point=box.getCenter(new THREE.Vector3());point.x+=size.x*1.05-(node.node.position.x-node.origin.x);onFrame([(point.x-center.x)*scale,(point.y-bounds.min.y)*scale,(point.z-center.z)*scale],Math.max(box.getSize(new THREE.Vector3()).x,box.getSize(new THREE.Vector3()).z)*scale);}
    else onFrame([0,size.y*scale/2,0],24);
  },[floor?.id,floorNodes,onFrame,scale,bounds,center.x,center.z,size.x,size.y,scene]);
  useEffect(() => {
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      let parent: THREE.Object3D | null = o;
      let floorId: string | undefined, roomId: string | undefined;
      while (parent) {
        const m = map.get(parent.name);
        if (m?.floorId) floorId = m.floorId;
        if (m?.roomId) roomId = m.roomId;
        parent = parent.parent;
      }
      const materials = Array.isArray(o.material) ? o.material : [o.material];
      materials.forEach((m: THREE.MeshStandardMaterial) => {
        if (!m.userData.base) m.userData.base = m.color.clone();
        m.color.copy(m.userData.base);
        m.opacity = floor && floorId !== floor.id ? 0.12 : 1;
        const transparent = m.opacity < 1;
        if (m.transparent !== transparent) { m.transparent = transparent; m.needsUpdate = true; }
        m.forceSinglePass = true;
        if (floor && floorId === floor.id && roomId) {
          const r = roomMap.get(roomId);
          m.color.set(colors[r?.status || ""] || "#8e9698");
          if (room?.id === roomId) m.emissive.set("#796444");
          else m.emissive.set("#000000");
        } else m.emissive.set("#000000");
        if(hovered && (floor ? roomId===hovered : floorId===hovered))m.emissive.set('#55432a');
        m.depthWrite = m.opacity > 0.5;
      });
    });
    invalidate();
  }, [floor, room, scene, map, roomMap,hovered, invalidate]);
  useEffect(
    () => () => prepared.dispose(),
    [prepared],
  );
  useFrame((_, dt) => {
    let moving = false;
    floorNodes.forEach(({ node, origin, id }) => {
      const x = origin.x + (floor?.id === id ? size.x * 1.05 : 0);
      if (Math.abs(node.position.x - x) < .001) { node.position.x = x; return; }
      node.position.x = THREE.MathUtils.lerp(node.position.x, x, reducedMotion ? 1 : Math.min(1, dt * 8));
      moving = true;
    });
    if (moving) invalidate();
  });
  function mapped(e: ThreeEvent<PointerEvent | MouseEvent>) {
    let node: THREE.Object3D | null = e.object;
    let found;
    while (node) {
      const m = map.get(node.name);
      if (m && (floor ? m.roomId : m.floorId)) {
        found = m;
        break;
      }
      node = node.parent;
    }
    return found;
  }
  return (
    <group
      scale={scale}
      position={[-center.x * scale, -bounds.min.y * scale, -center.z * scale]}
    >
      <primitive
        object={scene}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          const m = mapped(e);
          setHovered(m?.roomId||m?.floorId||null);
          const r = m?.roomId ? roomMap.get(m.roomId) : null;
          onHover(
            r
              ? `Unit ${r.roomNumber} · ${r.roomType.name} · ${r.roomType.sizeSqm} m² · ${money(r.price)} · ${r.status}`
              : m?.floorId
                ? building.floors.find((f) => f.id === m.floorId)?.name || ""
                : "",
          );
        }}
        onPointerOut={() => {onHover("");setHovered(null);}}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          const m = mapped(e);
          if (m?.roomId && floor) onRoom(m.roomId);
          else if (m?.floorId) onFloor(m.floorId);
        }}
      />
    </group>
  );
}
