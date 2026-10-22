"use client";
import { Canvas, useThree } from "@react-three/fiber";
import { Html, OrbitControls, useTexture } from "@react-three/drei";
import { Suspense, useEffect } from "react";
import { BackSide, SRGBColorSpace, PerspectiveCamera } from "three";
import type { PanoramaData } from "@/lib/types";
import ModelLoading from "../ModelLoading";
import { useLightQuality } from "../ViewerQuality";
function PanoramaZoom({ zoom }: { zoom: number }) {
  const getScene = useThree(state => state.get);
  const invalidate = useThree(state => state.invalidate);
  useEffect(() => {
    const { camera } = getScene();
    if (camera instanceof PerspectiveCamera) { camera.fov = zoom; camera.updateProjectionMatrix(); invalidate(); }
  }, [getScene, zoom, invalidate]);
  return null;
}
function Panorama({
  scene,
  onScene,
}: {
  scene: PanoramaData;
  onScene: (name: string) => void;
}) {
  const map = useTexture(scene.url, (texture) => {
    if (!Array.isArray(texture)) texture.colorSpace = SRGBColorSpace;
  });
  return (
    <>
      <mesh>
        <sphereGeometry args={[50, 64, 32]} />
        <meshBasicMaterial map={map} side={BackSide} />
      </mesh>
      {scene.hotspots?.map((h) => (
        <Html key={h.label} position={h.position} center>
          <button className="hotspot" onClick={() => onScene(h.target)}>
            <i />
            {h.label}
          </button>
        </Html>
      ))}
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        rotateSpeed={-0.35}
        target={[0, 0, 0]}
        enableDamping
      />
    </>
  );
}
export default function PanoramaViewer({
  scene,
  onScene,
  zoom,
}: {
  scene: PanoramaData;
  onScene: (name: string) => void;
  zoom: number;
}) {
  const light = useLightQuality();
  return (
    <Canvas
      frameloop="demand"
      camera={{ position: [0, 0, 0.1], fov: zoom }}
      dpr={light ? 0.8 : [1, 1.5]}
    >
      <PanoramaZoom zoom={zoom} />
      <Suspense
        fallback={
          <ModelLoading label="Loading 360° view…" />
        }
      >
        <Panorama scene={scene} onScene={onScene} />
      </Suspense>
    </Canvas>
  );
}
