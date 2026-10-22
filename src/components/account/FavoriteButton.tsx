"use client";
import { Heart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { notifyFavorite } from "./FavoriteToast";
import { useRouter } from "next/navigation";
export default function FavoriteButton({
  projectId,
  roomId,
  initialSaved = false,
}: {
  projectId?: string;
  roomId?: string;
  initialSaved?: boolean;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);
  const [burst, setBurst] = useState(0);
  const pending = useRef(false);
  const reduced = useReducedMotion();
  const router = useRouter();
  useEffect(() => {
    const controller = new AbortController();
    fetch(
      `/api/account/favorites?${projectId ? `projectId=${projectId}` : `roomId=${roomId}`}`,
      { signal: controller.signal, cache: "no-store" },
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && !controller.signal.aborted && !pending.current) setSaved(d.saved);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [projectId, roomId]);
  async function toggle() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const r = await fetch("/api/account/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, roomId }),
      });
      if (r.status === 401) {
        router.push(
          `/login?callbackUrl=${encodeURIComponent(location.pathname)}`,
        );
        return;
      }
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setSaved(d.saved);
      if (d.saved) setBurst((value) => value + 1);
      notifyFavorite(d.saved ? "saved" : "removed");
      router.refresh();
    } catch (e) {
      notifyFavorite("error", e instanceof Error ? e.message : "กรุณาลองใหม่อีกครั้ง");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <span className="favorite-wrap">
      <motion.button
        type="button"
        className={`icon-btn favorite ${saved ? "saved" : ""}`}
        aria-label={saved ? "Remove from favorites" : "Save residence"}
        aria-pressed={saved}
        aria-busy={busy}
        whileHover={reduced || busy ? undefined : { scale: 1.1, y: -2 }}
        whileTap={reduced || busy ? undefined : { scale: 0.86 }}
        transition={{ type: "spring", stiffness: 420, damping: 18 }}
        onClick={toggle}
        disabled={busy}
      >
        <motion.span className="favorite-heart" key={burst}
          animate={reduced ? undefined : { scale: burst && saved ? [1, 1.45, 0.9, 1.12, 1] : 1 }}
          transition={{ duration: 0.55 }}>
          <Heart size={18} fill={saved ? "currentColor" : "none"} />
        </motion.span>
        {burst > 0 && saved && !reduced && <span key={`burst-${burst}`} className="favorite-sparkles" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => <i key={i} style={{ rotate: `${i * 60}deg` }} />)}
        </span>}
      </motion.button>
    </span>
  );
}
