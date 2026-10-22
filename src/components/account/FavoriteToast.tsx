"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Heart, AlertCircle, X } from "lucide-react";

type Notice = { kind: "saved" | "removed" | "error"; message?: string; id: number };
export function notifyFavorite(kind: Notice["kind"], message?: string) {
  window.dispatchEvent(new CustomEvent("favorite-notice", { detail: { kind, message, id: Date.now() } }));
}

export default function FavoriteToast() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    const receive = (event: Event) => setNotice((event as CustomEvent<Notice>).detail);
    window.addEventListener("favorite-notice", receive);
    return () => window.removeEventListener("favorite-notice", receive);
  }, []);
  useEffect(() => {
    if (!notice || paused) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice, paused]);
  const title = notice?.kind === "saved" ? "บันทึกในรายการโปรดแล้ว" : notice?.kind === "removed" ? "นำออกจากรายการโปรดแล้ว" : "บันทึกไม่สำเร็จ";
  return <div className="favorite-toast-region" aria-live="polite" aria-atomic="true">
    <AnimatePresence mode="wait">
      {notice && <motion.div key={notice.id} className={`favorite-toast favorite-toast--${notice.kind}`}
        initial={{ opacity: 0, y: reduced ? 0 : 24, scale: reduced ? 1 : 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: reduced ? 0 : 12, scale: reduced ? 1 : 0.97 }}
        transition={{ duration: reduced ? 0.1 : 0.28 }}
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
        <span className="favorite-toast-icon" aria-hidden="true">{notice.kind === "saved" ? <Heart size={21} fill="currentColor" /> : notice.kind === "removed" ? <Check size={21} /> : <AlertCircle size={21} />}</span>
        <div className="favorite-toast-copy"><strong>{title}</strong><p>{notice.message || (notice.kind === "saved" ? "กลับมาดูที่พักที่ถูกใจได้ใน Saved residences" : notice.kind === "removed" ? "กดหัวใจอีกครั้งเพื่อบันทึกใหม่ได้เสมอ" : "กรุณาลองใหม่อีกครั้ง")}</p></div>
        <button type="button" className="favorite-toast-close" aria-label="ปิดการแจ้งเตือน" onClick={() => { setNotice(null); setPaused(false); }}><X size={17} /></button>
      </motion.div>}
    </AnimatePresence>
  </div>;
}
