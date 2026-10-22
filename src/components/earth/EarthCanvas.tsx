"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls, Stars, useTexture } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsType } from "three-stdlib";
import type { ProjectData } from "@/lib/types";
export function coordinates(lat: number, lon: number, r = 2) {
  const phi = THREE.MathUtils.degToRad(90 - lat),
    theta = THREE.MathUtils.degToRad(lon + 180);
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  );
}
type Props = {
  projects: ProjectData[];
  onSelect: (p: ProjectData | null,anchor?:{x:number;y:number}) => void;
  onLeave: () => void;
  selected?: string;
  zoom: number;
  region: string;
  focus: ProjectData | null;
};
function Globe({
  projects,
  onSelect,
  onLeave,
  selected,
  zoom,
  region,
  focus,
}: Props) {
  const [day, night, clouds] = useTexture([
    "/textures/earth/day.jpg",
    "/textures/earth/night.jpg",
    "/textures/earth/clouds.png",
  ], (textures) => { for (const texture of Array.isArray(textures) ? textures : [textures]) texture.colorSpace = THREE.SRGBColorSpace; });
  const controls = useRef<OrbitControlsType>(null);
  const getScene = useThree(state => state.get);
  const [near, setNear] = useState(false);
  const target = useRef<THREE.Vector3 | null>(null);
  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    const positions: Record<string, [number, number]> = {
      World: [22, 95],
      Asia: [25, 110],
      Europe: [48, 15],
      America: [25, -95],
      Australia: [-25, 135],
    };
    const [lat, lon] = focus
      ? [focus.latitude, focus.longitude]
      : positions[region] || positions.World;
    target.current = coordinates(lat, lon, Math.max(3.2, 6.6 - zoom * 0.7));
  }, [focus, region, zoom]);
  useFrame((_, delta) => {
    const {camera} = getScene();
    if (target.current) {
      camera.position.lerp(
        target.current,
        reduced ? 1 : Math.min(1, delta * 2),
      );
      controls.current?.update();
      if (camera.position.distanceTo(target.current) < 0.015) {
        setNear(camera.position.length() < 4.2);
        target.current = null;
      }
    }
  });
  const groups = useMemo(() => {
    const groups: ProjectData[][] = [];
    projects.forEach((p) => {
      const group =
        !near &&
        groups.find(
          (g) =>
            Math.hypot(
              g[0].latitude - p.latitude,
              g[0].longitude - p.longitude,
            ) < 5,
        );
      if (group) group.push(p);
      else groups.push([p]);
    });
    return groups;
  }, [projects, near]);
  return (
    <>
      <ambientLight intensity={0.42} />
      <directionalLight position={[-8, 5, 3]} intensity={2.8} />
      <mesh>
        <sphereGeometry args={[2, 96, 64]} />
        <meshPhongMaterial
          map={day}
          emissiveMap={night}
          emissive="#fff0ce"
          emissiveIntensity={0.8}
          shininess={12}
        />
      </mesh>
      <mesh scale={1.003}>
        <sphereGeometry args={[2, 64, 48]} />
        <meshPhongMaterial
          map={clouds}
          transparent
          opacity={0.4}
          depthWrite={false}
        />
      </mesh>
      <mesh scale={1.022}>
        <sphereGeometry args={[2, 64, 48]} />
        <shaderMaterial
          transparent
          side={THREE.BackSide}
          depthWrite={false}
          uniforms={{ glowColor: { value: new THREE.Color("#64b7ef") } }}
          vertexShader="varying vec3 vNormal; varying vec3 vPosition; void main(){vNormal=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.0);vPosition=p.xyz;gl_Position=projectionMatrix*p;}"
          fragmentShader="uniform vec3 glowColor; varying vec3 vNormal; varying vec3 vPosition;void main(){float i=pow(1.0-abs(dot(normalize(vNormal),normalize(-vPosition))),3.0);gl_FragColor=vec4(glowColor,i*.7);}"
        />
      </mesh>
      {groups.map((group, groupIndex) => {
        const p = group.find((p) => p.id === selected) || group[0];
        const neighbours = near ? projects.filter(other => Math.hypot(other.latitude-p.latitude,other.longitude-p.longitude)<1) : [];
        const offset = neighbours.length > 1 ? (neighbours.findIndex(other=>other.id===p.id)-(neighbours.length-1)/2)*75 : 0;
        return (
          <Html
            key={group.map((p) => p.id).join("-")}
            position={coordinates(p.latitude, p.longitude, 2.025)}
            center
            occlude="raycast"
            zIndexRange={[30, 0]}
          >
            <div
              className={`earth-marker ${selected === p.id ? "selected" : ""} ${groupIndex % 2 === 0 ? 'label-low' : ''}`}
              onPointerEnter={e => {if(e.pointerType==='touch')return;const box=e.currentTarget.getBoundingClientRect();onSelect(p,{x:box.x,y:box.y});}}
              onPointerLeave={e=>{if(e.pointerType!=='touch')onLeave();}}
            >
              <button
                aria-label={`Explore ${p.name}, ${p.province}`}
                onFocus={e => {const box=e.currentTarget.getBoundingClientRect();onSelect(p,{x:box.x+box.width/2,y:box.y+box.height/2});}}
                onClick={e => {
                  const box=e.currentTarget.getBoundingClientRect();onSelect(p,{x:box.x+box.width/2,y:box.y+box.height/2});
                  target.current = coordinates(
                    p.latitude,
                    p.longitude,
                    group.length > 1 ? 3.4 : getScene().camera.position.length(),
                  );
                }}
              >
                <i />
                {group.length > 1 && <b>{group.length}</b>}
              </button>
              <span style={offset ? {transform:`translateY(${offset}px)`} : undefined}>
                {p.province}
                <small>
                  {group.length > 1 ? `${group.length} RESIDENCES` : p.country}
                </small>
              </span>
            </div>
          </Html>
        );
      })}
      <OrbitControls
        ref={controls}
        enablePan={false}
        minDistance={3.05}
        maxDistance={8}
        enableDamping
        dampingFactor={0.055}
        rotateSpeed={0.45}
        zoomSpeed={0.5}
        autoRotate={!selected && !focus && !reduced}
        autoRotateSpeed={0.13}
        onStart={() => {
          target.current = null;
        }}
        onEnd={() => {
          setNear(getScene().camera.position.length() < 4.2);
        }}
      />
    </>
  );
}
export default function EarthCanvas(props: Props) {
  return (
    <Canvas
      camera={{ position: coordinates(22, 95, 6.6).toArray(), fov: 42 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
      onPointerMissed={(event) => {
        // Html markers share the canvas event container. Only a click on the
        // canvas itself should dismiss the preview, not a marker's DOM click.
        if (event.target instanceof HTMLCanvasElement) props.onSelect(null);
      }}
    >
      <Stars
        radius={100}
        depth={50}
        count={2200}
        factor={2}
        saturation={0.2}
        fade
        speed={0}
      />
      <Suspense
        fallback={
          <Html center>
            <span className="earth-canvas-loading">Loading Earth…</span>
          </Html>
        }
      >
        <Globe {...props} />
      </Suspense>
    </Canvas>
  );
}
