import type { CSSProperties } from "react";

export const MAX_VISIBLE_PHOTOS = 7;
export const photoIndex = (position: number, count: number) => ((Math.round(position) % count) + count) % count;

/** Keep only the selected card and its neighbours mounted, regardless of album size. */
export function photoWindow(position: number, count: number) {
  if (count < 1) return [];
  const anchor = Math.round(position);
  const size = Math.min(count, MAX_VISIBLE_PHOTOS);
  const start = anchor - Math.floor((size - 1) / 2);
  return Array.from({ length: size }, (_, offset) => {
    const slot = start + offset;
    return { slot, index: photoIndex(slot, count) };
  });
}

export function photoCardStyle(distance: number, count = MAX_VISIBLE_PHOTOS): CSSProperties {
  const depth = Math.abs(distance);
  const edge = Math.min(3, count / 2);
  return {
    transform: `translate(-50%, -50%) translate3d(calc(var(--card-step) * ${distance}), 0, ${-depth * 110}px) rotateY(${Math.max(-24, Math.min(24, -distance * 13))}deg) scale(${1 / (1 + depth * .16)})`,
    opacity: Math.max(0, Math.min(1, (edge - depth) * 2)) * Math.exp(-depth * .62),
    zIndex: Math.round(100 - depth * 10),
    pointerEvents: depth >= edge - .1 ? "none" : "auto",
  };
}
