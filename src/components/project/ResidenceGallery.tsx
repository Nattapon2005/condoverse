"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Expand, X, MoveHorizontal } from "lucide-react";
import photoCatalog from "@/content/residence-photos.json";
import "./residence-gallery.css";
import "./orbital-gallery.css";
import { photoCardStyle, photoWindow } from "./gallery-motion";
import { useGalleryMotion } from "./useGalleryMotion";

const subscribe = (notify: () => void) => {
  const query = matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const snapshot = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const serverSnapshot = () => true;
type Photo = { src: string; title: string; category: string; source: string; credit: string };

export default function ResidenceGallery({ assetRoot, name, credit }: { assetRoot: string; name: string; credit: string }) {
  const photos: Photo[] = (photoCatalog as Record<string, Photo[]>)[assetRoot] ?? [];
  const [category, setCategory] = useState("All");
  const filtered = category === "All" ? photos : photos.filter(photo => photo.category === category);
  return <div className="fx-photo-gallery">
    <div className="fx-photo-filters" role="group" aria-label="Photo categories">
      {["All", ...new Set(photos.map(photo => photo.category))].map(item => <button key={item} type="button" aria-pressed={item === category} onClick={() => setCategory(item)}>{item}<span>{item === "All" ? photos.length : photos.filter(photo => photo.category === item).length}</span></button>)}
    </div>
    {filtered.length > 0 && <PhotoRing key={category} photos={filtered} name={name} credit={credit} />}
  </div>;
}

function PhotoRing({ photos, name, credit }: { photos: Photo[]; name: string; credit: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const thumbnails = useRef<HTMLDivElement>(null);
  const viewerScroll = useRef({ x: 0, y: 0 });
  const drag = useRef<{ id: number; x: number; y: number; start: number; lastX: number; time: number; velocity: number; pixelsPerPhoto: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const keyboardFocus = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const reduced = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const count = photos.length;
  const { root, position, setPosition, dragTo, getPosition } = useGalleryMotion(reduced, count);
  const active = ((Math.round(position) % count) + count) % count;
  const photo = photos[active];
  const moving = count > 1 && visible && pageVisible && !paused && !hovered && !focused && !dragging && !expanded && !reduced;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: .2 });
    if (root.current) observer.observe(root.current);
    const visibility = () => setPageVisible(!document.hidden);
    document.addEventListener("visibilitychange", visibility);
    visibility();
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", visibility); };
  }, []);

  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(() => setPosition(value => Math.round(value) + 1), 5500);
    return () => clearTimeout(timer);
  }, [moving, position, setPosition]);

  useEffect(() => {
    if (!expanded) return;
    const previousOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [expanded]);

  useEffect(() => {
    const strip = thumbnails.current;
    const selected = strip?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (!expanded || !strip || !selected) return;
    const bounds = strip.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    if (item.left < bounds.left) strip.scrollLeft -= bounds.left - item.left + 12;
    else if (item.right > bounds.right) strip.scrollLeft += item.right - bounds.right + 12;
  }, [expanded, active]);

  useEffect(() => {
    if (!keyboardFocus.current || expanded) return;
    keyboardFocus.current = false;
    root.current?.querySelector<HTMLButtonElement>(".fx-coverflow-card.is-active")?.focus({ preventScroll: true });
  }, [active, expanded, root]);

  function choose(index: number) {
    const delta = ((index - active + count + count / 2) % count) - count / 2;
    setPosition(value => Math.round(value) + delta);
  }

  function finish(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (state.moved) {
      const momentum = !cancelled && performance.now() - state.time < 100 ? Math.max(-.8, Math.min(.8, -state.velocity * .25)) : 0;
      setPosition(value => Math.round(value + momentum));
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  return <div ref={root} className="fx-story-visual fx-coverflow fx-photo-ring orbital-gallery" data-dragging={dragging} data-motion={moving ? "playing" : "paused"}
    role="region" aria-roledescription="carousel" aria-label={`${name} photo collection`}
    onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(true); }}
    onPointerLeave={() => setHovered(false)}
    onFocusCapture={event => { if (!(event.target as HTMLElement).closest(".fx-slideshow-controls")) setFocused(true); }}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
    onPointerDown={event => {
      suppressClick.current = false;
      keyboardFocus.current = false;
      if (!event.isPrimary || event.button !== 0 || count < 2 || expanded || (event.target as HTMLElement).closest(".fx-slideshow-controls,.fx-coverflow-pagination,dialog")) return;
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, start: getPosition(), pixelsPerPhoto: Math.max(110, Math.min(260, event.currentTarget.clientWidth * .25)), lastX: event.clientX, time: performance.now(), velocity: 0, moved: false };
    }}
    onPointerMove={event => {
      const state = drag.current;
      if (!state || state.id !== event.pointerId) return;
      const dx = event.clientX - state.x;
      const dy = event.clientY - state.y;
      if (!state.moved) {
        if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) { drag.current = null; return; }
        if (Math.abs(dx) < 6) return;
        state.moved = true;
        suppressClick.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragging(true);
      }
      event.preventDefault();
      const now = performance.now();
      state.velocity = (event.clientX - state.lastX) / Math.max(1, now - state.time);
      state.lastX = event.clientX;
      state.time = now;
      dragTo(state.start - dx / state.pixelsPerPhoto);
    }}
    onPointerUp={event => finish(event)} onPointerCancel={event => finish(event, true)} onLostPointerCapture={event => finish(event, true)}
    onClickCapture={event => { if (suppressClick.current) { suppressClick.current = false; event.preventDefault(); event.stopPropagation(); } }}
    onKeyDown={event => {
      if (expanded || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      keyboardFocus.current = true;
      if (event.key === "Home") choose(0);
      else if (event.key === "End") choose(count - 1);
      else setPosition(value => Math.round(value) + (event.key === "ArrowRight" ? 1 : -1));
    }}>
    <div className="fx-coverflow-meta"><span><MoveHorizontal size={15} /> DRAG TO ROTATE · ลากเพื่อหมุน</span><span>{String(active + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}</span></div>
    <div className="fx-coverflow-halo" aria-hidden="true" /><div className="fx-coverflow-floor" aria-hidden="true" />
    <div className="fx-coverflow-space"><div className="fx-coverflow-ring">
      {photoWindow(position, count).map(({ slot, index }) => {
        const item = photos[index];
        return <button key={item.src} type="button" data-photo-slot={slot} className={`fx-coverflow-card${index === active ? " is-active" : ""}`}
          style={photoCardStyle(slot - getPosition(), count)}
          tabIndex={index === active ? 0 : -1} aria-label={`View ${item.title}`} aria-pressed={index === active}
          onClick={() => { if (index === active) { viewerScroll.current = { x: window.scrollX, y: window.scrollY }; setExpanded(true); dialog.current?.showModal(); } else choose(index); }}>
          <img src={item.src} alt={`${name}: ${item.title}`} draggable={false} loading={index === active ? "eager" : "lazy"} decoding="async" />
          <span className="fx-coverflow-card-top"><span>{name}</span><span>{String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}</span></span>
          <span className="fx-coverflow-card-caption"><span className="fx-coverflow-category">{item.category}</span><strong>{item.title}</strong><span className="fx-coverflow-cta">View full photo <Expand size={16} /></span></span>
        </button>;
      })}
    </div></div>
    <div className="fx-slideshow-controls" role="group" aria-label="Project slideshow controls">
      <button type="button" disabled={count < 2} aria-label="Previous project image" onClick={() => setPosition(value => Math.round(value) - 1)}><ChevronLeft size={19} /></button>
      {!reduced && count > 1 && <button type="button" aria-label={paused ? "Play project slideshow" : "Pause project slideshow"} onClick={() => { setPaused(value => !value); setFocused(false); }}>{paused ? <Play size={15} /> : <Pause size={15} />}</button>}
      <button type="button" disabled={count < 2} aria-label="Next project image" onClick={() => setPosition(value => Math.round(value) + 1)}><ChevronRight size={19} /></button>
    </div>
    <div className="fx-coverflow-pagination" role="group" aria-label="Choose photo">{photos.map((item, index) => <button key={item.src} type="button" aria-label={`Show ${item.title}`} aria-pressed={index === active} onClick={() => choose(index)}><span /></button>)}</div>
    <div className="fx-visual-caption"><span className="fx-status-dot" />{photo.category}<span>{photo.credit || credit}</span></div>
    <div className="fx-coverflow-progress" key={Math.round(position)} aria-hidden="true"><span /></div>
    <dialog ref={dialog} className="fx-photo-dialog" aria-label={`${name}: ${photo.title}`} onClose={() => {
      setExpanded(false);
      root.current?.querySelector<HTMLButtonElement>(".fx-coverflow-card.is-active")?.focus({ preventScroll: true });
      window.scrollTo({ left: viewerScroll.current.x, top: viewerScroll.current.y, behavior: "instant" });
    }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.current?.close();
      }}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          setPosition(value => Math.round(value) + (event.key === "ArrowRight" ? 1 : -1));
        } else if (event.key === "Home" || event.key === "End") {
          event.preventDefault(); choose(event.key === "Home" ? 0 : count - 1);
        }
      }}>
      <header className="fx-photo-viewer-header">
        <div><span>THE RESIDENCE COLLECTION</span><h2>{name}</h2></div>
        <div className="fx-photo-viewer-tools"><span>{String(active + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}</span><button className="fx-photo-close" type="button" aria-label="Close photo" onClick={() => dialog.current?.close()}><X size={22} /></button></div>
      </header>
      {expanded && <>
        <div className="fx-photo-viewer-stage">
          <img className="fx-photo-viewer-image" src={photo.src} alt={`${name}: ${photo.title}`} draggable={false} />
          {count > 1 && <><button className="fx-photo-viewer-prev" type="button" aria-label="Previous full photo" onClick={() => setPosition(value => Math.round(value) - 1)}><ChevronLeft size={24} /></button><button className="fx-photo-viewer-next" type="button" aria-label="Next full photo" onClick={() => setPosition(value => Math.round(value) + 1)}><ChevronRight size={24} /></button></>}
        </div>
        <div className="fx-photo-viewer-caption"><div aria-live="polite"><span>{photo.category}</span><h3>{photo.title}</h3></div><a href={photo.source} target="_blank" rel="noreferrer">{photo.credit || credit} ↗</a></div>
        <div ref={thumbnails} className="fx-photo-thumbnails" role="group" aria-label="Gallery thumbnails">{photos.map((item, index) => <button key={item.src} type="button" aria-label={`Open ${item.title}`} aria-pressed={index === active} onClick={() => choose(index)}><img src={item.src} alt="" loading="lazy" draggable={false} /></button>)}</div>
      </>}
    </dialog>
  </div>;
}
