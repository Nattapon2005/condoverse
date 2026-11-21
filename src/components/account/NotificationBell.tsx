"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  async function load() {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setItems(data.items || []);
      setUnread(data.unreadCount || 0);
      setLoaded(true);
    } catch {
      // ignore transient errors
    }
  }

  useEffect(() => {
    let cancelled = false;
    const fetchLatest = async () => {
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;
        setItems(data.items || []);
        setUnread(data.unreadCount || 0);
        setLoaded(true);
      } catch {
        // ignore transient errors
      }
    };
    void fetchLatest();
    const timer = setInterval(() => { void fetchLatest(); }, 60000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  async function markRead(id?: string) {
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { id } : { all: true }),
      });
      if (id) {
        setItems((prev) => prev.map((it) => (it.id === id ? { ...it, readAt: new Date().toISOString() } : it)));
        setUnread((prev) => Math.max(0, prev - 1));
      } else {
        setItems((prev) => prev.map((it) => ({ ...it, readAt: it.readAt || new Date().toISOString() })));
        setUnread(0);
      }
    } catch {
      // ignore
    }
  }

  return (
    <div ref={wrapRef} style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
      <button
        type="button"
        className="icon-btn"
        aria-label={`การแจ้งเตือน${unread > 0 ? ` (${unread} รายการใหม่)` : ""}`}
        aria-expanded={open}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) load();
        }}
        style={{ position: "relative" }}
      >
        <Bell size={18} aria-hidden="true" />
        {unread > 0 && (
          <span
            style={{
              position: "absolute",
              top: "-2px",
              right: "-2px",
              minWidth: "17px",
              height: "17px",
              padding: "0 4px",
              borderRadius: "999px",
              background: "#ef4444",
              color: "#fff",
              fontSize: "10px",
              fontWeight: 700,
              display: "grid",
              placeItems: "center",
              lineHeight: 1,
            }}
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="การแจ้งเตือนล่าสุด"
          style={{
            position: "absolute",
            top: "calc(100% + 10px)",
            right: 0,
            width: "min(360px, 90vw)",
            maxHeight: "420px",
            overflowY: "auto",
            background: "#141026",
            border: "1px solid rgba(167,139,250,0.28)",
            borderRadius: "16px",
            boxShadow: "0 20px 50px rgba(0,0,0,0.55)",
            zIndex: 80,
            padding: "14px",
            color: "#f5f3ff",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "10px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
            <strong style={{ fontSize: "0.95rem" }}>การแจ้งเตือน</strong>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markRead()}
                style={{
                  background: "none",
                  border: "none",
                  color: "#a78bfa",
                  fontSize: "0.8rem",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <CheckCheck size={14} /> อ่านทั้งหมด
              </button>
            )}
          </div>

          {!loaded ? (
            <p style={{ padding: "20px 8px", textAlign: "center", opacity: 0.7, fontSize: "0.88rem" }}>กำลังโหลด…</p>
          ) : items.length === 0 ? (
            <p style={{ padding: "24px 8px", textAlign: "center", opacity: 0.7, fontSize: "0.88rem" }}>ยังไม่มีการแจ้งเตือนใหม่</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "10px" }}>
              {items.map((item) => {
                const body = (
                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: "12px",
                      background: item.readAt ? "rgba(255,255,255,0.03)" : "rgba(139,92,246,0.16)",
                      border: item.readAt ? "1px solid rgba(255,255,255,0.06)" : "1px solid rgba(167,139,250,0.35)",
                      textAlign: "left",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", alignItems: "baseline" }}>
                      <strong style={{ fontSize: "0.88rem", color: "#fff" }}>{item.title}</strong>
                      <small style={{ opacity: 0.6, fontSize: "0.72rem", whiteSpace: "nowrap" }}>
                        {new Date(item.createdAt).toLocaleDateString("th-TH", { day: "numeric", month: "short" })}
                      </small>
                    </div>
                    <p style={{ margin: "4px 0 0", fontSize: "0.82rem", opacity: 0.82, lineHeight: 1.45 }}>{item.message}</p>
                  </div>
                );
                return item.link ? (
                  <Link
                    key={item.id}
                    href={item.link}
                    onClick={() => {
                      if (!item.readAt) markRead(item.id);
                      setOpen(false);
                    }}
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    {body}
                  </Link>
                ) : (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => { if (!item.readAt) markRead(item.id); }}
                    style={{ background: "none", border: "none", padding: 0, cursor: "pointer", width: "100%" }}
                  >
                    {body}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
