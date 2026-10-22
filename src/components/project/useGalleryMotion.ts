"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { photoCardStyle } from "./gallery-motion";

type Update = number | ((position: number) => number);

/** Pointer events only update refs. Paint at most once per frame; commit React on card changes. */
export function useGalleryMotion(reduced: boolean, count: number) {
  const root = useRef<HTMLDivElement>(null);
  const [position, commitPosition] = useState(0);
  const value = useRef(0);
  const target = useRef(0);
  const committed = useRef(0);
  const commands = useRef<{ move: (update: Update, immediate: boolean) => void; paint: () => void } | null>(null);

  useLayoutEffect(() => {
    let frame = 0, previous = 0;
    function paint() {
      root.current?.querySelectorAll<HTMLElement>("[data-photo-slot]").forEach(card => {
        const style = photoCardStyle(Number(card.dataset.photoSlot) - value.current, count);
        card.style.transform = String(style.transform);
        card.style.opacity = String(style.opacity);
        card.style.zIndex = String(style.zIndex);
        card.style.pointerEvents = style.pointerEvents!;
      });
      if (root.current) root.current.dataset.position = String(value.current);
      const selected = Math.round(value.current);
      if (committed.current !== selected) {
        committed.current = selected;
        commitPosition(selected);
      }
    }
    function tick(time: number) {
      frame = 0;
      const elapsed = previous ? Math.min(.05, (time - previous) / 1000) : 1 / 60;
      previous = time;
      if (reduced || Math.abs(target.current - value.current) < .0005) value.current = target.current;
      else value.current += (target.current - value.current) * (1 - Math.exp(-elapsed * 12));
      paint();
      if (value.current !== target.current) frame = requestAnimationFrame(tick);
      else previous = 0;
    }
    commands.current = {
      paint,
      move(update, immediate) {
        target.current = typeof update === "function" ? update(target.current) : update;
        if (immediate || reduced) value.current = target.current;
        if (!frame) frame = requestAnimationFrame(tick);
      },
    };
    paint();
    return () => {
      cancelAnimationFrame(frame);
      commands.current = null;
    };
  }, [root, reduced, count]);

  // A newly mounted neighbour needs the current fractional position before browser paint.
  useLayoutEffect(() => { commands.current?.paint(); }, [position]);
  const setPosition = useCallback((update: Update) => commands.current?.move(update, false), []);
  const dragTo = useCallback((next: number) => commands.current?.move(next, true), []);
  const getPosition = useCallback(() => value.current, []);
  return { root, position, setPosition, dragTo, getPosition };
}
