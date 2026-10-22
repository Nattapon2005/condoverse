"use client";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import ModelLoading from "../ModelLoading";
import { useLightQuality } from "../ViewerQuality";
import { Suspense, useMemo, useState,useCallback } from "react";
import type { BuildingData, FloorData, RoomData } from "@/lib/types";
import BuildingModel from "./BuildingModel";
import CameraController from "../camera/CameraController";
import FloorModel from '../floor/FloorModel';
export default function BuildingViewer({
  building,
  floor,
  room,
  onFloor,
  onRoom,
  onHover,
  floorPlan = false,
}: {
  building: BuildingData;
  floor?: FloorData;
  room?: RoomData;
  onFloor: (id: string) => void;
  onRoom: (id: string) => void;
  onHover: (text: string) => void;
  floorPlan?: boolean;
}) {
  const light = useLightQuality();
  const [frame,setFrame]=useState<{target:[number,number,number];radius:number}>({target:[0,12,0],radius:24});
  const onFrame=useCallback((target:[number,number,number],radius:number)=>{setFrame(current=>current.radius===radius&&current.target.every((n,i)=>Math.abs(n-target[i])<.01)?current:{target,radius});},[]);
  const target=frame.target;
  const position = useMemo<[number, number, number]>(
    () => [target[0]+frame.radius*1.3,target[1]+frame.radius*.9,target[2]+frame.radius*1.4],
    [target,frame.radius],
  );
  return (
    <Canvas frameloop="demand" camera={{ position: [33, 26, 36], fov: 42 }} dpr={light ? 0.8 : [1, 1.25]} gl={{ antialias: false, powerPreference: "high-performance" }}>
      <color attach="background" args={["#100e24"]} />
      <ambientLight intensity={1.7} />
      <directionalLight position={[15, 35, 20]} intensity={2.8} />
      <Suspense
        fallback={
          <ModelLoading label="Loading residence…" />
        }
      >
        {floorPlan && floor?.modelAsset ? <FloorModel floor={floor} room={room} onRoom={onRoom} onHover={onHover} onFrame={onFrame}/> : <BuildingModel
          building={building}
          floor={floor}
          room={room}
          onFloor={onFloor}
          onRoom={onRoom}
          onHover={onHover}
          onFrame={onFrame}
        />}
        {!light && <ContactShadows
          position={[0, -0.1, 0]}
          opacity={0.25}
          scale={65}
          blur={2.8}
          far={30}
          resolution={256}
          frames={1}
        />}
      </Suspense>
      <CameraController position={position} target={target} />
      <OrbitControls
        makeDefault
        target={target}
        minDistance={8}
        maxDistance={90}
        maxPolarAngle={Math.PI / 2.02}
        enableDamping
      />
    </Canvas>
  );
}
