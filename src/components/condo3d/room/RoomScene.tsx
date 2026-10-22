"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Html,
  OrbitControls,
  useGLTF,
} from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { RoomData } from "@/lib/types";
import CameraController from "../camera/CameraController";
import { canWalkTo, walkStart } from "./walk-collision";
import { accelerateMesh } from "../building/overview-batches";
import ModelLoading from "../ModelLoading";
import { useLightQuality } from "../ViewerQuality";
export type RoomMode = "3D View" | "Floor Plan" | "Walk Mode" | "360 View";
function WalkController({
  scene,
  movement,
  metadata,
  lookAt,
}: {
  scene: THREE.Object3D;
  movement: string;
  metadata?: Record<string, unknown> | null;
  lookAt?: [number, number, number];
}) {
  const getScene = useThree(state => state.get);
  const keys = useRef(new Set<string>());
  const yaw = useRef(0);
  const pitch = useRef(0);
  const bounds = useMemo(() => new THREE.Box3().setFromObject(scene), [scene]);
  const meshes = useMemo(() => {
    const items: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) items.push(o);
    });
    return items;
  }, [scene]);
  const startPosition = useMemo(() => walkStart(bounds, metadata), [bounds, metadata]);
  const floorY = startPosition.y - 1.6;
  useEffect(() => {
    const { camera, gl } = getScene();
    camera.position.copy(startPosition);
    camera.rotation.order = "YXZ";
    const direction = lookAt ? new THREE.Vector3(...lookAt).sub(startPosition) : new THREE.Vector3(0, 0, -1);
    yaw.current = Math.atan2(-direction.x, -direction.z);
    pitch.current = THREE.MathUtils.clamp(Math.atan2(direction.y, Math.hypot(direction.x, direction.z)), -1.1, 1.1);
    let dragging = false;
    const down = (e: KeyboardEvent) => {
      if (
        [
          "w",
          "a",
          "s",
          "d",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
        ].includes(e.key)
      ) {
        keys.current.add(e.key);
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key);
    const start = (e: PointerEvent) => {
      dragging = true;
      gl.domElement.setPointerCapture(e.pointerId);
    };
    const stop = () => {
      dragging = false;
    };
    const move = (e: PointerEvent) => {
      if (dragging) {
        yaw.current -= e.movementX * 0.003;
        pitch.current = THREE.MathUtils.clamp(
          pitch.current - e.movementY * 0.003,
          -1.1,
          1.1,
        );
      }
    };
    const blur = () => keys.current.clear();
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("blur", blur);
    gl.domElement.addEventListener("pointerdown", start);
    gl.domElement.addEventListener("pointermove", move);
    gl.domElement.addEventListener("pointerup", stop);
    gl.domElement.addEventListener("pointercancel", stop);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      removeEventListener("blur", blur);
      gl.domElement.removeEventListener("pointerdown", start);
      gl.domElement.removeEventListener("pointermove", move);
      gl.domElement.removeEventListener("pointerup", stop);
      gl.domElement.removeEventListener("pointercancel", stop);
    };
  }, [getScene, startPosition, lookAt]);
  useFrame((_, dt) => {
    const {camera} = getScene();
    const k = keys.current;
    camera.rotation.set(pitch.current, yaw.current, 0);
    const v = new THREE.Vector3(
      Number(k.has("d") || k.has("ArrowRight") || movement === "right") -
        Number(k.has("a") || k.has("ArrowLeft") || movement === "left"),
      0,
      Number(k.has("s") || k.has("ArrowDown") || movement === "back") -
        Number(k.has("w") || k.has("ArrowUp") || movement === "forward"),
    );
    if (!v.lengthSq()) return;
    v.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw.current);
    const distance = Math.min(dt, 0.05) * 2;
    if (canWalkTo(camera.position, v, distance, meshes, floorY)) {
      const next = camera.position
        .clone()
        .addScaledVector(v, distance);
      next.x = THREE.MathUtils.clamp(
        next.x,
        bounds.min.x + 0.3,
        bounds.max.x - 0.3,
      );
      next.z = THREE.MathUtils.clamp(
        next.z,
        bounds.min.z + 0.3,
        bounds.max.z - 0.3,
      );
      camera.position.copy(next);
    }
  });
  return null;
}
function Interior({
  room,
  mode,
  movement,
}: {
  room: RoomData;
  mode: RoomMode;
  movement: string;
}) {
  const gltf = useGLTF(room.roomType.modelAsset!.url);
  const scene = useMemo(() => {
    const copy = gltf.scene.clone(true);
    copy.traverse(object => { if (object instanceof THREE.Mesh) accelerateMesh(object); });
    return copy;
  }, [gltf.scene]);
  const bounds = useMemo(() => new THREE.Box3().setFromObject(scene), [scene]);
  const center = useMemo(() => bounds.getCenter(new THREE.Vector3()), [bounds]);
  const size = bounds.getSize(new THREE.Vector3());
  const radius = Math.max(size.x, size.z, 5);
  const [hotspot, setHotspot] = useState<[number, number, number] | null>(null);
  const pos = useMemo<[number, number, number]>(
    () =>
      mode === "Floor Plan"
        ? [center.x, center.y + radius * 1.7, center.z + 0.01]
        : hotspot
          ? [hotspot[0] + 4, hotspot[1] + 4, hotspot[2] + 4]
          : [center.x + radius, center.y + radius, center.z + radius],
    [mode, center, radius, hotspot],
  );
  const target = useMemo<[number, number, number]>(
    () => hotspot || center.toArray(),
    [center, hotspot],
  );
  return (
    <>
      <primitive object={scene} />
      {mode === "Walk Mode" ? (
        <WalkController scene={scene} movement={movement} metadata={room.roomType.modelAsset?.metadata} lookAt={room.roomType.hotspots?.[0]?.position} />
      ) : (
        <>
          <CameraController position={pos} target={target} />
          <OrbitControls
            makeDefault
            target={target}
            enableRotate={mode !== "Floor Plan"}
            minDistance={2}
            maxDistance={radius * 4}
            maxPolarAngle={Math.PI / 2.05}
          />
        </>
      )}
      {mode !== "Walk Mode" &&
        room.roomType.hotspots?.map((h) => (
          <Html
            key={h.label}
            position={h.position}
            center
            zIndexRange={[20, 0]}
          >
            <button className="hotspot" onClick={() => setHotspot(h.position)}>
              <i />
              {h.label}
            </button>
          </Html>
        ))}
    </>
  );
}
export default function RoomScene({
  room,
  mode = "3D View",
  movement = "",
}: {
  room: RoomData;
  mode?: RoomMode;
  movement?: string;
}) {
  const light = useLightQuality();
  return (
    <Canvas
      frameloop={mode === "Walk Mode" ? "always" : "demand"}
      camera={{ position: [12, 12, 12], fov: 42, near: 0.05, far: 1000 }}
      dpr={light ? 0.8 : [1, 1.5]}
    >
      <color attach="background" args={["#e8eae4"]} />
      <ambientLight intensity={1.7} />
      <directionalLight position={[10, 20, 10]} intensity={2.7} />
      <Suspense
        fallback={
          <ModelLoading label={`Preparing room ${room.roomNumber}…`} />
        }
      >
        <Interior room={room} mode={mode} movement={movement} />
        {!light && <ContactShadows
          position={[0, -0.22, 0]}
          opacity={0.22}
          scale={30}
          blur={2.5}
          far={10}
          resolution={256}
          frames={1}
        />}
      </Suspense>
    </Canvas>
  );
}
