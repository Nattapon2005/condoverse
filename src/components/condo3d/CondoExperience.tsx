"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  ChevronRight,
  Layers,
  RotateCcw,
  MousePointer2,
} from "lucide-react";
import type { ProjectData } from "@/lib/types";
import { pretty, listingPrice } from "@/lib/format";
import { SceneBoundary } from "../SceneBoundary";
import { ViewerQuality } from "./ViewerQuality";
import { BuildingSelect } from "./BuildingSelect";
import "./viewer.css";
import "../project/future-project.css";
import "./residence-sidebar.css";
import "./viewer-theme.css";
const BuildingViewer = dynamic(() => import("./building/BuildingViewer"), {
  ssr: false,
  loading: () => (
    <div className="loading">
      <span>Loading residence…</span>
    </div>
  ),
});
const ProjectViewer = dynamic(() => import("./building/ProjectViewer"), { ssr: false, loading: () => <div className="loading">Loading project…</div> });
export default function CondoExperience({ initial }: { initial: ProjectData }) {
  const [project, setProject] = useState(initial);
  const [hover, setHover] = useState("");
  const [phase, setPhase] = useState("BUILDING");
  const [error, setError] = useState("");
  const query = useSearchParams();
  const building =
    project.buildings?.find((b) => b.id === query.get("building")) ||
    project.buildings?.[0];
  const overview = Boolean(project.overview && !query.get("building"));
  const floor = building?.floors.find((f) => f.id === query.get("floor"));
  const room = floor?.rooms.find((r) => r.id === query.get("room"));
  const floorPlan = query.get("view") === "plan";
  useEffect(() => {
    const update = () => {
      if (document.hidden) return;
      fetch(`/api/projects/${initial.slug}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((p) => {
          setProject(current => JSON.stringify(current) === JSON.stringify(p) ? current : p);
          setError("");
        })
        .catch(() =>
          setError(
            "Live availability could not refresh. Reservation availability is always checked at confirmation.",
          ),
        );
    };
    const id = setInterval(update, 15000);
    addEventListener("focus", update);
    return () => {
      clearInterval(id);
      removeEventListener("focus", update);
    };
  }, [initial.slug]);
  function navigate(values: Record<string, string>) {
    const q = new URLSearchParams(values);
    setHover("");
    window.history.pushState(null, "", `?${q}`);
  }
  function selectFloor(id: string) {
    setPhase("FLOOR_TRANSITION");
    navigate({ building: building!.id, floor: id });
    setTimeout(() => setPhase("FLOOR"), 450);
  }
  if (!building)
    return (
      <main className="fx-project fx-empty-viewer">
        <img src={project.coverImage} alt={project.name} className="fx-empty-poster" />
        <div className="fx-empty-content">
          <p className="fx-kicker">RESIDENCE EXPLORER / {project.country}</p>
          <h1>{project.name}</h1>
          <p>The next perspective is coming.</p>
          <p>This residence has no published 3D model yet. Explore its architecture and location in the project story.</p>
          <Link href={`/projects/${project.slug}`} className="fx-button">
            <ArrowLeft size={18} /> Explore the residence
          </Link>
        </div>
      </main>
    );
  const mapped = building.modelAsset?.mappings?.some((m) => m.floorId);
  return (
    <main className={`viewer-page ${"fx-viewer"}`}>
      {true && (
        <div className="fx-viewer-mission">
          <div className="viewer-context">
            <Link href={`/projects/${project.slug}`} className="viewer-back"><ArrowLeft size={16} /> Project details</Link>
            <nav className="viewer-breadcrumb" aria-label="Model location">
              <button className="text-button" onClick={() => navigate({})}>{project.name}</button>
              {!overview && <><ChevronRight size={14} /><span>{building.name}</span></>}
              {floor && <><ChevronRight size={14} /><span>{floor.name}</span></>}
            </nav>
          </div>
          <div className="fx-viewer-steps"><span className={overview ? "active" : ""}>00 <span>Project</span></span><ChevronRight size={13}/><span className={!overview && !floor ? "active" : ""}>01 <span>Building</span></span><ChevronRight size={13}/><span className={floor && !room ? "active" : ""}>02 <span>Floor</span></span><ChevronRight size={13}/><span className={room ? "active" : ""}>03 <span>Residence</span></span></div>
        </div>
      )}
      <div className="viewer-main">
        <section className="building-stage" aria-label="Interactive building">
          <div className="viewer-title">
            <p className="eyebrow">A NEW PERSPECTIVE</p>
            <h1>{overview ? project.name : floor ? floor.name : building.name}</h1>
            <p className="muted">
              {overview ? "Choose a building to explore its floors and residences." : floor
                ? "Find the space that feels like yours."
                : "Every floor, a different point of view."}
            </p>
          </div>
          <SceneBoundary key={overview ? "project" : `${building.id}:${floorPlan ? floor?.id : "building"}`}
            poster={project.coverImage}
            modelUrls={[overview ? project.overview?.url : floorPlan && floor?.modelAsset ? floor.modelAsset.url : building.modelAsset?.url].filter((url): url is string => Boolean(url))}>
            <>
              {overview ? (
                <ProjectViewer project={project} onBuilding={(id) => navigate({ building: id })} onHover={setHover} />
              ) : building.modelAsset ? (
                <BuildingViewer
                  building={building}
                  floor={floor}
                  room={room}
                  floorPlan={floorPlan}
                  onFloor={selectFloor}
                  onRoom={(id) =>
                    navigate({
                      building: building.id,
                      floor: floor!.id,
                      room: id,
                      ...(floorPlan ? { view: "plan" } : {}),
                    })
                  }
                  onHover={setHover}
                />
              ) : (
                <div className="loading">
                  <p className="notice">
                    A building model has not been added yet. Browse the floor
                    list to explore available rooms.
                  </p>
                </div>
              )}
            </>
          </SceneBoundary>
          <div className="viewer-stage-bottom">
            <ViewerQuality />
            <span className="row">
              <MousePointer2 size={15} />
              {hover || "Drag to orbit · Scroll to zoom"}
            </span>
            <button
              className="btn light"
              onClick={() => {
                navigate(project.overview ? {} : { building: building.id });
                setPhase("BUILDING");
              }}
            >
              <RotateCcw size={15} /> Reset view
            </button>
          </div>
          {phase === "FLOOR_TRANSITION" && (
            <div className="transition-label">
              Preparing {floor?.name || "your floor"}…
            </div>
          )}
        </section>
        <aside className="viewer-sidebar residence-sidebar" aria-label="Choose a floor or residence">
          {true && (
            <div className="residence-summary"><img src={project.coverImage} alt=""/><div><span>{project.province} / {project.country}</span><strong>{project.name}</strong></div><small>Demonstration model · sample rooms and prices</small></div>
          )}
          <div className="sidebar-top">
            <BuildingSelect
              value={overview ? "" : building.id}
              options={[
                ...(project.overview ? [{ value: "", label: "Entire project", description: `${project.buildings?.length || 0} buildings` }] : []),
                ...(project.buildings || []).map(b => ({ value: b.id, label: b.name, description: `${b.floorCount} floors` })),
              ]}
              onChange={(value) => {
                setHover("");
                setPhase("BUILDING");
                navigate(value ? { building: value } : {});
              }}
            />
          </div>
          {overview ? <div className="floor-list" aria-label="Buildings">
            {project.buildings?.map(b => <button key={b.id} className="floor-option" onClick={() => navigate({ building: b.id })}>
              <Box size={20} /><span>{b.name}<small>{b.floorCount} floors · {b.floors.flatMap(f => f.rooms).filter(r => r.status === "AVAILABLE").length} available</small></span><ChevronRight size={16} />
            </button>)}
          </div> : <>
          {!mapped && building.modelAsset && (
            <p className="mapping-note">
              This model is for visual reference. Select floors from the list;
              model interaction becomes available once its nodes are mapped.
            </p>
          )}
          <div className="floor-heading row between">
            <div className="residence-list-heading">
              <span><Layers size={16} /> {floor ? floor.name : "Choose your floor"}</span>
              <small>{floor ? `${floor.rooms.length} residences · ${floor.rooms.filter(r => r.status === "AVAILABLE").length} available` : `${building.floors.length} floors · select one to explore`}</small>
            </div>
            {floor && (
              <button
                className="text-button"
                onClick={() => navigate({ building: building.id })}
              >
                <ArrowLeft size={13} /> All floors
              </button>
            )}
          </div>
            {floor?.modelAsset && (
              <div className="residence-view-switch" role="group" aria-label="Floor view">
                <button className="btn light" aria-pressed={!floorPlan} onClick={() => navigate({ building: building.id, floor: floor.id, ...(room ? { room: room.id } : {}) })}>Building view</button>
                <button className="btn light" aria-pressed={floorPlan} onClick={() => navigate({ building: building.id, floor: floor.id, view: "plan", ...(room ? { room: room.id } : {}) })}>Floor plan</button>
              </div>
            )}
          <p className="residence-scroll-hint">{floor ? "Select a residence · scroll for more" : "Select a floor · scroll for more"}</p>
          <div className="floor-list" aria-label={floor ? "Residences on this floor" : "Floors"} tabIndex={0}>
            {floor && floor.rooms.length === 0 && <p className="mapping-note">Common area — no demonstration residences on this floor.</p>}
            {!floor
              ? [...building.floors].reverse().map((f) => (
                  <button
                    key={f.id}
                    onClick={() => selectFloor(f.id)}
                    className="floor-option"
                  >
                    <span className="floor-number">
                      {String(f.floorNumber).padStart(2, "0")}
                    </span>
                    <span>
                      {f.name}
                      <small>
                        {f.rooms.filter((r) => r.status === "AVAILABLE").length}{" "}
                        available · {f.rooms.length} residences
                      </small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                ))
              : floor.rooms.map((r) => (
                  <button
                    className={`room-option ${room?.id === r.id ? "active" : ""}`}
                    aria-pressed={room?.id === r.id}
                    key={r.id}
                    onClick={() =>
                      navigate({
                        building: building.id,
                        floor: floor.id,
                        room: r.id,
                        ...(floorPlan ? { view: "plan" } : {}),
                      })
                    }
                  >
                    <div className="residence-card-heading">
                      <strong>Unit {r.roomNumber}</strong>
                      <span className={`badge ${r.status}`}>
                        {pretty(r.status)}
                      </span>
                    </div>
                    <div className="residence-card-details">
                      <span>{r.roomType.bedrooms} bed</span><span>{r.roomType.sizeSqm} m²</span>
                      {r.direction && r.direction.toLowerCase() !== "unknown" && <span>{r.direction}</span>}
                    </div>
                    <div className="residence-card-footer"><span><small>{r.listingType === "RENT" ? "Monthly rent" : "Price"}</small><strong>{listingPrice(r)}</strong></span>{room?.id === r.id ? <span className="residence-selected-label">✓ Selected</span> : <ChevronRight size={17} aria-hidden="true" />}</div>
                  </button>
                ))}
          </div>
          {room ? (
            <div className="selected-room">
              <p className="eyebrow">YOUR SELECTED RESIDENCE</p>
              <h5>Unit {room.roomNumber}</h5>
              <div className="selected-room-actions">
              <Link href={`/rooms/${room.id}`} className="btn">
                <Box size={16} /> Step inside <ArrowRight size={16} />
              </Link>
              {room.status === "AVAILABLE" ? <Link href={`/booking/${room.id}`} className="btn light"> Reserve  </Link> : <button className="btn light" disabled>Currently unavailable</button>}
              </div>
            </div>
          ) : (
            <div className="viewer-legend">
              <span>
                <i className="AVAILABLE" />
                Available
              </span>
              <span>
                <i className="RESERVED" />
                Reserved
              </span>
              <span>
                <i className="SOLD" />
                Sold
              </span>
            </div>
          )}
          </>}
          {error && (
            <p className="mapping-note" role="status">
              {error}
            </p>
          )}
        </aside>
      </div>
    </main>
  );
}
