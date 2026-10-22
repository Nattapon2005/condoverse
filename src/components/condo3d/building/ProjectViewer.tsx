"use client";
import { Suspense, useEffect, useMemo } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import ModelLoading from "../ModelLoading";
import { useLightQuality } from "../ViewerQuality";
import * as THREE from "three";
import type { ProjectOverviewData } from "@/lib/project-overview";
import type { ProjectData } from "@/lib/types";
import { prepareBuilding } from "./overview-batches";

function ProjectModel({ project, onBuilding, onHover }: Props) {
  const overview = project.overview!;
  const { scene } = useGLTF(overview.url);
  const mappingKey = JSON.stringify(overview.buildings);
  const mappings = useMemo(() => (JSON.parse(mappingKey) as ProjectOverviewData["buildings"]).map(b => ({ nodeName: b.nodeName, floorId: b.buildingId, roomId: null })), [mappingKey]);
  const prepared = useMemo(() => prepareBuilding(scene, mappings), [scene, mappings]);
  useEffect(() => () => prepared.dispose(), [prepared]);
  const bounds = useMemo(() => new THREE.Box3().setFromObject(prepared.scene), [prepared]);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = 24 / Math.max(size.x, size.y, size.z, 1);
  function buildingAt(event: ThreeEvent<MouseEvent | PointerEvent>) {
    let node: THREE.Object3D | null = event.object;
    while (node) {
      const mapping = mappings.find(m => m.nodeName === node!.name);
      if (mapping) return project.buildings?.find(b => b.id === mapping.floorId);
      node = node.parent;
    }
  }
  return <group scale={scale} position={[-center.x * scale, -center.y * scale, -center.z * scale]}>
    <primitive object={prepared.scene} onClick={(event: ThreeEvent<MouseEvent>) => {
      event.stopPropagation(); const building = buildingAt(event); if (building) onBuilding(building.id);
    }} onPointerMove={(event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation(); const building = buildingAt(event); onHover(building ? building.name + ' · Select to explore floors' : '');
    }} onPointerOut={() => onHover('')} />
  </group>;
}
type Props = { project: ProjectData; onBuilding: (id: string) => void; onHover: (text: string) => void };
function ProjectControls() {
  const { camera, size, invalidate } = useThree();
  const portrait = size.width < size.height;
  const target = useMemo<[number, number, number]>(() => [0, portrait ? 4 : 0, 0], [portrait]);
  useEffect(() => {
    const distance = Math.max(1, size.height / size.width);
    camera.position.set(28 * distance, 20 * distance + target[1], 30 * distance);
    camera.lookAt(...target);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, target, invalidate]);
  return <OrbitControls makeDefault target={target} minDistance={10} maxDistance={100} maxPolarAngle={Math.PI / 2.02} enableDamping />;
}
export default function ProjectViewer(props: Props) {
  const light = useLightQuality();
  return <Canvas frameloop="demand" camera={{ position: [28, 20, 30], fov: 42 }} dpr={light ? 0.8 : [1, 1.25]} gl={{ antialias: false }}>
    <color attach="background" args={["#100e24"]} />
    <ambientLight intensity={1.7} />
    <directionalLight position={[15, 35, 20]} intensity={2.8} />
    <Suspense fallback={<ModelLoading label="Loading project…" />}><ProjectModel {...props} /></Suspense>
    <ProjectControls />
  </Canvas>;
}
