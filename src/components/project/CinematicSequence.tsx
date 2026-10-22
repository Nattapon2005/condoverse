"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, Pause, Play, MapPin, ScanLine } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { CinematicScene } from "./cinematic-scenes";
import { cameraTransform, dampCamera, getTourFrame, TOUR_SCENE_SECONDS, TOUR_TRANSITION_START } from "./cinematic-motion";
import "./cinematic-tour.css";

type TourControls = { toggle: () => void; pause: () => void; select: (index: number) => void };

export default function CinematicSequence({
  name, slug, cover, credit, scenes, location, coordinates,
}: {
  name: string; slug: string; cover: string;
  credit: string; scenes: CinematicScene[];
  location?: string; coordinates?: string;
}) {
  const section = useRef<HTMLElement>(null);
  const controls = useRef<TourControls | null>(null);
  const [playing, setPlaying] = useState(true);
  const [activeScene, setActiveScene] = useState(0);

  useEffect(() => {
    const currentSection = section.current;
    if (!currentSection || !scenes.length) return;
    const el = currentSection;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add({
      reduced: "(prefers-reduced-motion: reduce)",
      animated: "(prefers-reduced-motion: no-preference)",
    }, (context) => {
      const reduced = !!context.conditions?.reduced;
      const layers = Array.from(el.querySelectorAll<HTMLElement>(".fx-tour-scene"));
      const photographs = layers.map(layer => layer.querySelector("img")!);
      const intro = el.querySelector<HTMLElement>(".fx-hero-intro")!;
      const rig = el.querySelector<HTMLElement>(".fx-tour-camera")!;
      const count = scenes.length;
      let position = 0, target = 0, auto = !reduced && count > 1;
      let visible = false, lastTime = 0, dirty = true, disposed = false;
      let reportedAuto: boolean | undefined;
      let reportedScene = -1;
      let pointerX = 0, pointerY = 0, cameraX = 0, cameraY = 0;
      let scrollOrigin = window.scrollY;
      const ready = new Set<number>();
      const decoding = new Set<number>();

      function onImageLoad() {
        photographs.forEach((img, index) => {
          if (!img.complete || !img.naturalWidth || ready.has(index) || decoding.has(index)) return;
          decoding.add(index);
          // Decode before the dissolve so a new image never blocks its first visible frame.
          void img.decode().catch(() => undefined).then(() => {
            if (disposed) return;
            decoding.delete(index);
            if (img.naturalWidth) ready.add(index);
            dirty = true;
          });
        });
      }
      photographs.forEach(img => img.addEventListener("load", onImageLoad));
      onImageLoad();

      function render() {
        const frame = getTourFrame(position, count);
        const blend = reduced || !ready.has(frame.next) ? 0 : frame.blend;
        layers.forEach((layer, index) => {
          const isCurrent = index === frame.current;
          const isNext = index === frame.next && blend > 0;
          const opacity = isCurrent ? 1 : isNext ? blend : 0;
          layer.style.opacity = String(opacity);
          layer.style.zIndex = isNext ? "2" : isCurrent ? "1" : "0";
          layer.style.visibility = opacity ? "visible" : "hidden";
          if (opacity) photographs[index].style.transform = reduced
            ? "none"
            : cameraTransform(isCurrent ? frame.currentTravel : frame.nextTravel, index);
        });
        const selectedScene = blend > .5 ? frame.next : frame.current;
        el.dataset.scene = String(selectedScene);
        if (reportedScene !== selectedScene) { reportedScene = selectedScene; setActiveScene(selectedScene); }
        el.dataset.motion = auto ? "playing" : "paused";
        if (reportedAuto !== auto) { reportedAuto = auto; setPlaying(auto); }
      }

      function canRender(candidate: number) {
        const frame = getTourFrame(candidate, count);
        return ready.has(frame.current) &&
          (frame.fraction < TOUR_TRANSITION_START || ready.has(frame.next));
      }

      function tick(time: number) {
        const elapsed = lastTime ? Math.min(time - lastTime, .05) : 0;
        lastTime = time;
        if (!visible || document.hidden) return;
        if (auto) {
          const candidate = position + elapsed / TOUR_SCENE_SECONDS;
          if (canRender(candidate)) {
            position = target = candidate;
            dirty = true;
          }
        } else if (!reduced && Math.abs(target - position) > .00001) {
          const candidate = dampCamera(position, target, elapsed);
          if (canRender(candidate)) { position = candidate; dirty = true; }
        }
        if (!reduced && (Math.abs(pointerX - cameraX) > .001 || Math.abs(pointerY - cameraY) > .001)) {
          cameraX = dampCamera(cameraX, pointerX, elapsed, 3);
          cameraY = dampCamera(cameraY, pointerY, elapsed, 3);
          rig.style.transform = `translate3d(${cameraX * -7}px,${cameraY * -5}px,0)`;
        }
        if (dirty) { render(); dirty = false; }
      }

      function stop() {
        auto = false;
        target = position;
        dirty = true;
        setPlaying(false);
      }
      controls.current = {
        pause: stop,
        select(index) {
          stop();
          position = target = index;
          dirty = true;
          render();
        },
        toggle() {
          if (auto) stop();
          else { auto = !reduced && count > 1; setPlaying(auto); dirty = true; }
        },
      };
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        lastTime = 0;
      }, { threshold: .05 });
      observer.observe(el.querySelector(".fx-hero-sticky")!);
      const onPointer = (event: PointerEvent) => {
        if (event.pointerType !== "mouse" || reduced) return;
        const bounds = el.getBoundingClientRect();
        pointerX = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
        pointerY = Math.max(-1, Math.min(1, event.clientY / window.innerHeight * 2 - 1));
      };
      const resetPointer = () => { pointerX = 0; pointerY = 0; };
      const onVisibility = () => { lastTime = 0; };
      el.addEventListener("pointermove", onPointer);
      el.addEventListener("pointerleave", resetPointer);
      document.addEventListener("visibilitychange", onVisibility);

      const updateIntro = (progress: number, immediate = false) => {
        const opacity = 1 - gsap.utils.clamp(0, 1, progress / .38);
        intro.inert = opacity < .1;
        const values = { autoAlpha: opacity, y: (1 - opacity) * -24 };
        if (immediate) gsap.set(intro, values);
        else gsap.to(intro, { ...values, duration: .8, ease: "power2.out", overwrite: true });
      };
      const trigger = reduced ? null : ScrollTrigger.create({
        trigger: el, start: "top top", end: "bottom bottom", invalidateOnRefresh: true,
        onUpdate(self) {
          const delta = window.scrollY - scrollOrigin;
          scrollOrigin = window.scrollY;
          updateIntro(self.progress);
          if (Math.abs(delta) < 1 || !visible) return;
          // Add movement to the current shot instead of jumping from autoplay to an absolute scroll frame.
          if (auto) { auto = false; target = position; setPlaying(false); }
          target = Math.max(0, target + delta / window.innerHeight * .7);
          dirty = true;
        },
      });
      if (trigger) updateIntro(trigger.progress, true);
      else gsap.set(intro, { autoAlpha: 1, y: 0 });
      render();
      gsap.ticker.add(tick);
      return () => {
        disposed = true;
        gsap.ticker.remove(tick);
        gsap.killTweensOf(intro);
        trigger?.kill();
        observer.disconnect();
        el.removeEventListener("pointermove", onPointer);
        el.removeEventListener("pointerleave", resetPointer);
        document.removeEventListener("visibilitychange", onVisibility);
        photographs.forEach(img => img.removeEventListener("load", onImageLoad));
        controls.current = null;
        intro.inert = false;
        rig.style.transform = "";
      };
    }, el);
    return () => media.revert();
  }, [scenes]);

  return (
    <section className="fx-sequence fx-tour" ref={section} aria-label={`${name} cinematic architectural introduction`}>
      <div className="fx-hero-sticky">
        <img className="fx-hero-poster" src={cover} alt="" fetchPriority="high" />
        <div className="fx-tour-viewport" aria-hidden="true">
          <div className="fx-tour-camera">
            {scenes.map((item, index) => (
              <div className="fx-tour-scene" key={item.src} style={{ opacity: index === 0 ? 1 : 0 }}>
                <img src={item.src} alt="" fetchPriority={index === 0 ? "high" : "low"} decoding="async"
                  onError={(event) => { if (event.currentTarget.getAttribute("src") !== cover) event.currentTarget.src = cover; }} />
              </div>
            ))}
          </div>
        </div>
        <div className="fx-hero-shade" />
        <div className="fx-hero-coordinate">
          <span className="fx-status-dot" /> THE CONDOVERSE COLLECTION
        </div>
        <div className="fx-hero-intro" onFocusCapture={() => controls.current?.pause()}>
          <p className="fx-kicker">A NEW DIMENSION OF LIVING</p>
          <h1>{name.split(" ")[0]}<br /><em>{name.split(" ").slice(1).join(" ")}</em></h1>
          <p className="fx-hero-description">Beyond the city.<br />Closer to your own universe.</p>
          <Link className="fx-link" href={`/projects/${slug}/3d`}>Enter the residence <ArrowUpRight size={19} /></Link>
        </div>
        <aside className="fx-tour-dossier" aria-label="Residence location">
          <div className="fx-tour-dossier-label"><ScanLine size={16} /> RESIDENCE / AT A GLANCE</div>
          <p><MapPin size={16} /> {location || name}</p>
          {coordinates && <code>{coordinates}</code>}
          <Link href="#residence-overview">Discover the details <ArrowUpRight size={16} /></Link>
        </aside>
        <div className="fx-hero-bottom">
          <a href="#residence-overview" className="fx-scroll-cue"><ArrowDown size={16} /><span>SCROLL TO DISCOVER</span></a>
          {/* {
          scenes.length > 1 &&
          <div className="fx-tour-index" role="group" aria-label="Choose architectural scene">
            <div>{scenes.map((scene, index) => <button key={scene.src} type="button" aria-label={`Show ${scene.title}`} aria-pressed={activeScene === index} onClick={() => controls.current?.select(index)}><span /></button>)}</div>
          </div>} */}

          {scenes.length > 1 && <button className="fx-tour-play" type="button"
            aria-label={playing ? "Pause architectural tour" : "Play architectural tour"}
            onClick={() => controls.current?.toggle()}>{playing ? <Pause size={14} /> : <Play size={14} />}</button>}
        </div>
        <span className="fx-image-credit">Photography · {credit}</span>
      </div>
    </section>
  );
}
