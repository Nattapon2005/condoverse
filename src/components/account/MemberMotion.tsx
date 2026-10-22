"use client";

import { useRef, useSyncExternalStore, type ReactNode } from "react";
import { motion, useMotionValue, useSpring, useScroll } from "framer-motion";

const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotion(callback: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
function useReducedMotion() {
  return useSyncExternalStore(subscribeMotion, () => window.matchMedia(motionQuery).matches, () => true);
}

export default function MemberMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const smoothX = useSpring(x, { stiffness: 55, damping: 25 });
  const smoothY = useSpring(y, { stiffness: 55, damping: 25 });
  const { scrollYProgress } = useScroll();
  return <div ref={root} className="member-motion" onPointerMove={event => {
    if (reduced || event.pointerType !== "mouse") return;
    const bounds = root.current?.getBoundingClientRect();
    if (!bounds) return;
    x.set((event.clientX - bounds.left - bounds.width / 2) * 0.045);
    y.set((event.clientY - window.innerHeight / 2) * 0.06);
  }} onPointerLeave={() => { x.set(0); y.set(0); }}>
    {!reduced && <motion.div className="member-scroll-progress" style={{ scaleX: scrollYProgress }} />}
    <motion.div aria-hidden="true" className="member-ambient" style={reduced ? undefined : { x: smoothX, y: smoothY }}><i /><i /><i /></motion.div>
    <div className="member-content-layer">{children}</div>
  </div>;
}

export function MemberReveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  return <motion.div className={className} initial={false} whileInView={reduced ? undefined : { y: [18, 0], opacity: [0.75, 1] }} viewport={{ once: true, amount: 0.1 }} transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}>{children}</motion.div>;
}
