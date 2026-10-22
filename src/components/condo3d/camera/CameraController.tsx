"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
export default function CameraController({
  position,
  target,
  onDone,
}: {
  position: [number, number, number];
  target: [number, number, number];
  onDone?: () => void;
}) {
  const { camera, invalidate } = useThree();
  const active = useRef(true);
  const look = useRef(new THREE.Vector3(...target));
  useEffect(() => {
    active.current = true;
    invalidate();
  }, [position, target, invalidate]);
  useFrame((_, dt) => {
    if (!active.current) return;
    const end = new THREE.Vector3(...position);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    camera.position.lerp(end, reduced ? 1 : Math.min(1, dt * 3));
    look.current.lerp(
      new THREE.Vector3(...target),
      reduced ? 1 : Math.min(1, dt * 3),
    );
    camera.lookAt(look.current);
    if (camera.position.distanceTo(end) < 0.05) {
      active.current = false;
      onDone?.();
    } else invalidate();
  });
  return null;
}
