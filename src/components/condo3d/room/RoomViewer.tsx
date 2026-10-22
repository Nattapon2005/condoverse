"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Box,
  Footprints,
  Scan,
  Rotate3D,
  Plus,
  Minus,
} from "lucide-react";
import { SceneBoundary } from "../../SceneBoundary";
import { ViewerQuality } from "../ViewerQuality";
import type { RoomData } from "@/lib/types";
import type { RoomMode } from "./RoomScene";
import { money } from "@/lib/format";
import "../viewer.css";
const RoomScene = dynamic(() => import("./RoomScene"), { ssr: false });
const PanoramaViewer = dynamic(() => import("../panorama/PanoramaViewer"), {
  ssr: false,
});
export function RoomPreview({ room }: { room: RoomData }) {
  return (
    <SceneBoundary modelUrls={room.roomType.modelAsset ? [room.roomType.modelAsset.url] : []} poster={room.gallery?.[0] || room.roomType.gallery?.[0]}>
      {room.roomType.modelAsset ? (
        <RoomScene room={room} />
      ) : (
        <div className="loading">
          <p className="muted">
            A 3D model will be added to this residence soon.
          </p>
        </div>
      )}
    </SceneBoundary>
  );
}
export default function RoomViewer({ room }: { room: RoomData }) {
  const q = useSearchParams();
  const modes: RoomMode[] = ["3D View", "Floor Plan", "Walk Mode", "360 View"];
  const mode = modes.find((m) => m === q.get("mode")) || "3D View";
  const [panoramaLoaded, setPanoramaLoaded] = useState(mode === "360 View");
  const [interiorLoaded, setInteriorLoaded] = useState(mode !== "360 View" && !(mode === "Floor Plan" && room.roomType.floorPlanAsset));
  const [movement, setMovement] = useState("");
  const [pano, setPano] = useState(room.panoramas?.[0]?.name || "");
  const [zoom, setZoom] = useState(70);
  const scene =
    room.panoramas?.find((p) => p.name === pano) || room.panoramas?.[0];
  const icons = [Box, Scan, Footprints, Rotate3D];
  const model = room.roomType.modelAsset;
  const floorPlan = room.roomType.floorPlanAsset;
  function changeMode(m: string) {
    setMovement("");
    if (m === "360 View") setPanoramaLoaded(true);
    else if (!(m === "Floor Plan" && floorPlan)) setInteriorLoaded(true);
    window.history.replaceState(null, "", `?mode=${encodeURIComponent(m)}`);
  }
  return (
    <main className="viewer-page room-viewer">
      <header className="viewer-header">
        <Link href={`/rooms/${room.id}`} className="row">
          <ArrowLeft size={18} />
          <span className="brand">CONDOVERSE</span>
        </Link>
        <span className="muted">
          {room.floor?.building.project.name} · Residence {room.roomNumber}
        </span>
      </header>
      <section
        className={`room-full-view ${mode === "360 View" ? "is-panorama" : ""}`}
      >
        <div className="room-view-info">
          <p className="eyebrow">A CLOSER LOOK</p>
          <h1>Residence {room.roomNumber}</h1>
          <p>
            {room.roomType.bedrooms} bedroom · {room.roomType.sizeSqm} m² ·{" "}
            {room.direction} facing
          </p>
          {model?.metadata?.demonstration === true && <p>Illustrative interior · shared sample layout</p>}
        </div>
        <div className="canvas-container">
          <SceneBoundary
            key={`${room.id}:${mode === "360 View" ? scene?.url || "no-panorama" : "interior"}`}
            modelUrls={model ? [model.url] : []}
            textureUrls={scene ? [scene.url] : []}
            poster={room.gallery?.[0] || room.roomType.gallery?.[0]}
            fallback={
              <div className="room-unavailable">
                <p className="notice">
                  This view could not load. Choose another mode or return to the
                  residence details.
                </p>
              </div>
            }
          >
            <>
              {model && (interiorLoaded || (mode !== "360 View" && !(mode === "Floor Plan" && floorPlan))) && (
                <div style={{ height: "100%", display: mode !== "360 View" && !(mode === "Floor Plan" && floorPlan) ? "block" : "none" }}>
                  <RoomScene room={room} mode={mode === "360 View" ? "3D View" : mode} movement={movement} />
                </div>
              )}
              {scene && panoramaLoaded && (
                <div style={{ height: "100%", display: mode === "360 View" ? "block" : "none" }}>
                  <PanoramaViewer scene={scene} onScene={setPano} zoom={zoom} />
                </div>
              )}
              {mode === "360 View" && !scene && (
                <div className="room-unavailable">
                  <p className="notice">
                    A 360° tour has not been added to this residence yet.
                    Explore the 3D or floor plan view.
                  </p>
                </div>
              )}
              {mode === "Floor Plan" && floorPlan && (
              <img
                className="plan-image"
                src={floorPlan.url}
                alt={`${room.roomType.name} floor plan`}
              />
              )}
              {mode !== "360 View" && !(mode === "Floor Plan" && floorPlan) && !model && (
              <div className="room-unavailable">
                <p className="notice">
                  The model for this room type has not been uploaded yet.
                </p>
              </div>
              )}
            </>
          </SceneBoundary>
        </div>
        <div className="room-view-actions">
          <ViewerQuality />
          <Link
            className={`btn warm ${room.status !== "AVAILABLE" ? "disabled-link" : ""}`}
            href={`/booking/${room.id}`}
          >
            {room.status === "AVAILABLE"
              ? `Reserve · ${money(room.price)}`
              : "Currently unavailable"}
          </Link>
          {mode === "Walk Mode" && (
            <button className="btn light" onClick={() => changeMode("3D View")}>
              Exit walk mode
            </button>
          )}
        </div>
        {mode === "Walk Mode" && model && (
          <>
            <div className="walk-help">
              W A S D to move
              <br />
              Drag to look around
            </div>
            <div className="walk-pad" aria-label="Touch walking controls">
              {[
                ["", ""],
                ["forward", "↑"],
                ["", ""],
                ["left", "←"],
                ["back", "↓"],
                ["right", "→"],
              ].map(([dir, label], i) =>
                dir ? (
                  <button
                    key={dir}
                    aria-label={`Move ${dir}`}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setMovement(dir);
                    }}
                    onPointerUp={() => setMovement("")}
                    onPointerCancel={() => setMovement("")}
                    onBlur={() => setMovement("")}
                  >
                    {label}
                  </button>
                ) : (
                  <span key={i} />
                ),
              )}
            </div>
          </>
        )}
        {mode === "360 View" && scene && (
          <div className="panorama-scenes stack">
            <label className="sr-only" htmlFor="panorama">
              Panorama scene
            </label>
            <select
              id="panorama"
              value={pano}
              onChange={(e) => setPano(e.target.value)}
            >
              {room.panoramas?.map((p) => (
                <option key={p.name}>{p.name}</option>
              ))}
            </select>
            <div className="row">
              <button
                className="btn light"
                aria-label="Zoom in panorama"
                onClick={() => setZoom((z) => Math.max(35, z - 10))}
              >
                <Plus size={16} />
              </button>
              <button
                className="btn light"
                aria-label="Zoom out panorama"
                onClick={() => setZoom((z) => Math.min(100, z + 10))}
              >
                <Minus size={16} />
              </button>
            </div>
          </div>
        )}
        <nav className="room-toolbar" aria-label="Room view modes">
          {modes.map((m, i) => {
            const Icon = icons[i];
            return (
              <button
                key={m}
                className={mode === m ? "active" : ""}
                aria-pressed={mode === m}
                onClick={() => changeMode(m)}
              >
                <Icon size={18} />
                {m}
              </button>
            );
          })}
        </nav>
      </section>
    </main>
  );
}
