"use client";
import { useEffect, useRef, useState } from "react";
import type { SequenceData } from "@/lib/types";
export default function SequenceShowcase({
  sequence,
  cover,
  name,
}: {
  sequence: SequenceData | null;
  cover: string;
  name: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!sequence || !canvas.current || !container.current) return;
    const c = canvas.current,
      el = container.current,
      ctx = c.getContext("2d");
    if (!ctx) return;
    let active = true,
      raf = 0,
      current = -1;
    const cache = new Map<number, HTMLImageElement>();
    const mobile = window.matchMedia("(max-width:700px)").matches;
    const count =
      mobile && sequence.mobileFrameCount
        ? sequence.mobileFrameCount
        : sequence.frameCount;
    const pattern =
      mobile && sequence.mobilePattern
        ? sequence.mobilePattern
        : sequence.pattern;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    function draw(img: HTMLImageElement) {
      if (!active || !ctx) return;
      const dpr = Math.min(devicePixelRatio, 1.5);
      c.width = el.clientWidth * dpr;
      c.height = el.clientHeight * dpr;
      const scale = Math.max(c.width / img.width, c.height / img.height);
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(
        img,
        (c.width - img.width * scale) / 2,
        (c.height - img.height * scale) / 2,
        img.width * scale,
        img.height * scale,
      );
      setReady(true);
    }
    function load(i: number) {
      if (cache.has(i)) return cache.get(i)!;
      const img = new Image();
      img.src = pattern.replace("{frame}", String(i + 1).padStart(4, "0"));
      img.onload = () => {
        if (active && i === current) draw(img);
      };
      cache.set(i, img);
      return img;
    }
    function update() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        const progress = reduced
          ? 0
          : Math.min(1, Math.max(0, -rect.top / Math.max(1, innerHeight)));
        current = Math.round(progress * (count - 1));
        const img = load(current);
        if (img.complete && img.naturalWidth) draw(img);
        for (
          let i = Math.max(0, current - 3);
          i <= Math.min(count - 1, current + 6);
          i++
        )
          load(i);
        for (const key of cache.keys())
          if (Math.abs(key - current) > 15) cache.delete(key);
      });
    }
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    return () => {
      active = false;
      cancelAnimationFrame(raf);
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
      cache.clear();
    };
  }, [sequence]);
  return (
    <div className="project-showcase" ref={container}>
      <img
        src={cover}
        alt={`${name} architectural showcase`}
        className={ready ? "sequence-hidden" : ""}
      />
      {sequence && (
        <canvas
          ref={canvas}
          className={ready ? "" : "sequence-hidden"}
          aria-label={`${name} scroll-controlled architectural sequence`}
        />
      )}
      <span className="showcase-caption">
        {sequence
          ? "SCROLL TO EXPLORE THE ARCHITECTURE"
          : "AN ADDRESS WITH A DIFFERENT PERSPECTIVE"}
      </span>
    </div>
  );
}
