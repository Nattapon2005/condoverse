"use client";
import { Html, useProgress } from "@react-three/drei";
import { useEffect, useState } from "react";

export default function ModelLoading({ label }: { label: string }) {
  const { loaded, total } = useProgress();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(timer);
  }, []);
  return <Html center zIndexRange={[10, 0]}>
    <div className="model-loading" role="status" aria-live="polite">
      <strong>{label}</strong>
      <progress aria-label="Loading 3D assets" />
      <small>{total > loaded ? "Downloading 3D assets…" : "Preparing the 3D view…"}</small>
      {slow && <small>This is taking longer than usual. You can still use the lists and navigation.</small>}
    </div>
  </Html>;
}
