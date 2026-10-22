"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import {useRouter} from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Compass,
  Globe2,
  Minus,
  Plus,
  Search,
  X,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { SceneBoundary } from "../SceneBoundary";
import type { ProjectData } from "@/lib/types";
import SiteNavigation from "@/components/SiteNavigation";
import type { ProfileUser } from "@/components/account/ProfileEditor";
import { listingPrice } from "@/lib/format";
import "./earth.css";
import "./discovery-dialog.css";
const EarthCanvas = dynamic(() => import("./EarthCanvas"), {
  ssr: false,
  loading: () => (
    <div className="earth-loading">
      Loading Earth<span>Discovering a world of residences</span>
    </div>
  ),
});
const regions = ["World", "Asia", "Europe", "America", "Australia"];
export default function EarthExperience({
  projects,
  error,
  account,
}: {
  projects: ProjectData[];
  error?: string;
  account?: ProfileUser | null;
}) {
  const [region, setRegion] = useState("World");
  const [selected, setSelected] = useState<ProjectData | null>(null);
  const [search, setSearch] = useState("");
  const [list, setList] = useState(false);
  const discoveryDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!list) return;
    const dialog = discoveryDialog.current;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    dialog?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [list]);
  const [zoom, setZoom] = useState(0);
  const [focus, setFocus] = useState<ProjectData | null>(null);
  const [cardPosition,setCardPosition]=useState<{left:number;top:number;width:number}|undefined>();
  const router=useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduced = useReducedMotion();
  const cancelHide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const select = useCallback(
    (p: ProjectData | null,anchor?:{x:number;y:number}) => {
      cancelHide();
      setSelected(p);
      if(p&&anchor){const width=innerWidth<=700?innerWidth-44:370;const x=innerWidth<=700?22:anchor.x+width+45<innerWidth?anchor.x+35:anchor.x-width-35;const y=anchor.y+245<innerHeight?anchor.y+30:anchor.y-230;setCardPosition({width,left:Math.max(22,Math.min(innerWidth-width-22,x)),top:Math.max(110,Math.min(innerHeight-225,y))});}
      else setCardPosition(undefined);
    },
    [cancelHide],
  );
  const hide = useCallback(() => {
    cancelHide();
    timer.current = setTimeout(() => setSelected(null), 380);
  }, [cancelHide]);
  const visible = projects.filter((p) =>
    `${p.name} ${p.province} ${p.country}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <main className="earth-page">
      <div className="earth-stage">
        <SceneBoundary
          fallback={
            <div className="earth-loading">
              The globe is unavailable.
              <span>Explore all residences from the list.</span>
            </div>
          }
        >
          <EarthCanvas
            projects={projects}
            onSelect={select}
            onLeave={hide}
            selected={selected?.id}
            zoom={zoom}
            region={region}
            focus={focus}
          />
        </SceneBoundary>
      </div>
      <SiteNavigation user={account} />
      <div className="earth-left-panel">
      <aside className="region-nav" aria-label="Explore by continent">
        {regions.map((r) => (
          <button
            key={r}
            className={region === r ? "active" : ""}
            onClick={() => {
              setRegion(r);
              setFocus(null);
            }}
          >
            {r}
          </button>
        ))}
      </aside>
      <div className="earth-intro">
        <span className="earth-kicker">YOUR NEXT CHAPTER STARTS HERE</span>
        <h1>
          A world of
          <br />
          possibilities.<span>A place of your own.</span>
        </h1>
        <button className="earth-link" aria-haspopup="dialog" onClick={() => setList(true)}>
          Find your residence <ArrowRight size={19} />
        </button>
      </div>
      </div>
      <div className="world-stats">
        <p>A BETTER PLACE TO LIVE</p>
        <div>
          {[
            [new Set(projects.map((p) => p.country)).size, "COUNTRIES"],
            [new Set(projects.map((p) => p.province)).size, "CITIES"],
            [projects.length, "RESIDENCES"],
          ].map(([n, l]) => (
            <div key={l}>
              <strong>{String(n).padStart(2, "0")}</strong>
              <span>{l}</span>
            </div>
          ))}
        </div>
      </div>
      {selected && (
        <motion.aside
          key={selected.id}
          initial={{ opacity: 0, y: reduced ? 0 : 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="condo-preview"
          style={cardPosition?{...cardPosition,bottom:'auto',right:'auto'}:undefined}
          onPointerEnter={cancelHide}
          onPointerLeave={e=>{if(e.pointerType!=='touch')hide();}}
          aria-label={`${selected.name} preview`}
        >
          <button
            className="preview-close"
            aria-label="Close preview"
            onClick={() => select(null)}
          >
            <X size={16} />
          </button>
          <img
            src={selected.coverImage}
            alt={`${selected.name} architecture`}
          />
          <div>
            <span className="preview-location">
              {selected.province}, {selected.country}
            </span>
            <h2>{selected.name}</h2>
            <p>{listingPrice(selected)}</p>
            <span className="available-count">
              {selected.availableRoomCount} sample rooms
            </span>
            <Link
              href={`/projects/${selected.slug}`}
              onClick={e => {e.preventDefault();cancelHide();setFocus(selected);setTimeout(()=>router.push(`/projects/${selected.slug}`),reduced?0:450);}}
            >
              View Project <ArrowRight size={16} />
            </Link>
          </div>
        </motion.aside>
      )}
      <div className="earth-bottom">
        <div className="compass">
          <Compass size={44} strokeWidth={0.65} />
          <span>DRAG TO EXPLORE</span>
        </div>
        <div className="earth-bottom-center">
          <Globe2 size={15} />
          <span>ONE WORLD. EXTRAORDINARY PLACES.</span>
        </div>
        <div className="globe-controls">
          <button
            onClick={() => setZoom((z) => Math.max(-3, z - 1))}
            aria-label="Zoom out"
          >
            <Minus size={17} />
          </button>
          <button
            onClick={() => setZoom((z) => Math.min(3, z + 1))}
            aria-label="Zoom in"
          >
            <Plus size={17} />
          </button>
          <button
            onClick={() => setList(!list)}
            aria-label="Open residence list"
            aria-haspopup="dialog"
          >
            <Search size={17} />
          </button>
        </div>
      </div>
      {error && (
        <div className="earth-error" role="status">
          {error}
        </div>
      )}
      {list && (
        <dialog ref={discoveryDialog} className="discovery-dialog" aria-labelledby="discovery-title"
          onKeyDown={event => {
            if (event.key !== "Tab") return;
            const controls = event.currentTarget.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input:not([disabled]), [tabindex='0']");
            const first = controls[0];
            const last = controls[controls.length - 1];
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
          }}
          onCancel={() => setList(false)}
          onClick={event => { if (event.target === event.currentTarget) setList(false); }}>
        <aside className="earth-discovery">
          <div className="row between">
            <span className="eyebrow">FIND YOUR PLACE</span>
            <button
              className="icon-btn"
              onClick={() => setList(false)}
              aria-label="Close residence list"
            >
              <X size={18} />
            </button>
          </div>
          <h2 id="discovery-title">
            Extraordinary
            <br />
            addresses.
          </h2>
          <label htmlFor="project-search" className="sr-only">
            Search residences or cities
          </label>
          <div className="discovery-search">
          <Search size={19} aria-hidden="true" />
          <input
            id="project-search"
            placeholder="Search a residence or city"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          </div>
          <div className="discovery-count"><span>THE COLLECTION</span><span aria-live="polite">{visible.length} {visible.length === 1 ? "residence" : "residences"}</span></div>
          <div className="discovery-results">
            {visible.map((p) => (
              <article key={p.id}>
                <button
                  className="discovery-image"
                  onClick={() => {
                    select(p);
                    setFocus(p);
                    setList(false);
                  }}
                  aria-label={`Locate ${p.name} on Earth`}
                >
                  <img src={p.coverImage} alt={p.name} />
                </button>
                <div>
                  <span className="eyebrow">{p.province}</span>
                  <Link href={`/projects/${p.slug}`}>
                    <h3>{p.name}</h3>
                  </Link>
                  <p>
                    {listingPrice(p)} · {p.availableRoomCount} available rooms
                  </p>
                  <Link href={`/projects/${p.slug}`}>
                    View Project <ArrowUpRight size={14} />
                  </Link>
                </div>
              </article>
            ))}
            {!visible.length && (
              <div className="discovery-empty"><Search size={28} aria-hidden="true" /><h3>No residences found</h3><p>Try another city or residence name.</p><button type="button" onClick={() => setSearch("")}>Clear search</button></div>
            )}
          </div>
          <Link href="/explore" className="btn">
            Explore all residences <ArrowRight size={16} />
          </Link>
        </aside>
        </dialog>
      )}
      <Link className="earth-explore-footer" href="/explore">
        THE COLLECTION <ArrowDown size={13} />
      </Link>
      <a className="earth-attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        Location data © OpenStreetMap contributors
      </a>
    </main>
  );
}
