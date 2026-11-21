"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Bookmark, Building2, ChevronRight, ClipboardList, Heart, Layers3, LayoutDashboard, Settings, ShieldCheck, UserRound, X } from "lucide-react";
import { SignOut } from "./AccountActions";
import Avatar from "./Avatar";
import type { ProfileUser } from "./ProfileEditor";

const subscribeToPortal = () => () => { };
const getPortalTarget = () => document.body;
const getServerPortalTarget = () => null;

export default function AccountSettings({ user, admin = false, variant = "settings", className = "" }: { user: ProfileUser; admin?: boolean; variant?: "settings" | "avatar"; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const pendingDestination = useRef<string | null>(null);
  const portalTarget = useSyncExternalStore(subscribeToPortal, getPortalTarget, getServerPortalTarget);
  const trigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const previousOverflow = useRef("");
  const locked = useRef(false);
  useEffect(() => () => {
    if (locked.current) document.body.style.overflow = previousOverflow.current;
  }, []);
  const [open, setOpen] = useState(false);
  const [ownerPlan, setOwnerPlan] = useState<{ plan: string; used: number; limit: number } | null>(null);
  const [planUnavailable, setPlanUnavailable] = useState(false);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    fetch("/api/owner-subscriptions", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("Unable to load owner plan");
        return response.json();
      })
      .then(data => { setOwnerPlan(data); setPlanUnavailable(false); })
      .catch(() => { if (!controller.signal.aborted) setPlanUnavailable(true); });
    return () => controller.abort();
  }, [open]);
  const [entered, setEntered] = useState(false);
  useLayoutEffect(() => {
    if (!open || !dialog.current || dialog.current.open) return;
    previousOverflow.current = document.body.style.overflow;
    locked.current = true;
    document.body.style.overflow = "hidden";
    dialog.current.showModal();
    closeButton.current?.focus({ preventScroll: true });
    // Paint the off-screen panel after showModal() before starting its entrance.
    // Animating during the hidden dialog's mount can skip the entire entrance.
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
    };
  }, [open]);
  const id = useId();
  const close = () => setOpen(false);
  const profile = admin ? "/admin/profile" : "/profile";
  return <>
    <button ref={trigger} className={`account-settings-trigger ${variant === "avatar" ? "account-menu-trigger" : ""} ${className}`} type="button" aria-label={variant === "avatar" ? "เปิดเมนูบัญชีของฉัน" : "เปิดการตั้งค่าโปรไฟล์"} aria-haspopup="dialog" aria-expanded={open} onClick={() => {
      if (!locked.current) setOpen(true);
    }}>{variant === "avatar" ? <Avatar name={user.name} avatar={user.avatar} /> : <Settings size={20} />}</button>
    {portalTarget && createPortal(<dialog ref={dialog} className="account-settings-dialog" aria-labelledby={id} onCancel={event => { event.preventDefault(); close(); }} onClose={() => { document.body.style.overflow = previousOverflow.current; locked.current = false; trigger.current?.focus({ preventScroll: true }); }}>
      <AnimatePresence onExitComplete={() => {
        dialog.current?.close();
        setEntered(false);
        const destination = pendingDestination.current;
        pendingDestination.current = null;
        if (destination) router.push(destination);
      }}>
        {open && <motion.div className="account-settings-overlay" onClick={event => { if (event.target === event.currentTarget) close(); }} onClickCapture={event => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          const link = (event.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
          const href = link?.getAttribute("href");
          if (!href?.startsWith("/") || href.startsWith("//") || link?.target === "_blank") return;
          event.preventDefault();
          pendingDestination.current = href;
          close();
        }}>
          <motion.div className="account-settings-backdrop" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: entered ? 1 : 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: "easeInOut" }} />
          <motion.section className="account-settings-panel" initial={{ x: "100%" }} animate={{ x: entered ? 0 : "100%", transition: { type: "tween", duration: 1.8, ease: [0.25, 0.1, 0.25, 1] } }} exit={{ x: "100%" }} transition={{ type: "tween", duration: 1.2, ease: [0.25, 0.1, 0.25, 1] }}>
            <header><div><span>{user.role === "ADMIN" ? "ADMINISTRATOR" : "YOUR PERSONAL SPACE"}</span><h2 id={id}>บัญชีของฉัน</h2></div><button ref={closeButton} className="account-settings-close" aria-label="ปิดการตั้งค่า" onClick={close}><X size={22} /></button></header>
            <div className="settings-identity"><Avatar name={user.name} avatar={user.avatar} /><h3>{user.name}</h3><p>{user.email}</p><span className="settings-role">{user.role === "ADMIN" ? "Administrator" : "CondoVerse member"}</span></div>
            <Link href="/owner-plans" className="settings-plan-card" onClick={close}>
              <span className="settings-plan-heading"><span className="settings-plan-icon"><Layers3 size={21} /></span><span><small>สำหรับเจ้าของคอนโด</small><strong>แพ็กเกจลงประกาศ</strong></span><ArrowUpRight size={20} /></span>
              <span className="settings-plan-summary" aria-live="polite">
                {planUnavailable ? <span>ดูแพ็กเกจและสิทธิ์ของคุณ</span> : ownerPlan ? <><strong>{ownerPlan.plan === "PRO" ? "Pro" : "Free"}<small>แพ็กเกจปัจจุบัน</small></strong><span>ใช้แล้ว <b>{ownerPlan.used} / {ownerPlan.limit}</b> ประกาศ</span></> : <span>กำลังโหลดแพ็กเกจของคุณ…</span>}
              </span>
              <span className="settings-plan-action">ดูแพ็กเกจ / จัดการสิทธิ์<ChevronRight size={16} /></span>
            </Link>
            <nav aria-label="ตั้งค่าบัญชี">
              <Link href={profile} onClick={close}><UserRound size={21} /><span><strong>แก้ไขโปรไฟล์</strong><small>เปลี่ยนรูป ชื่อ และข้อมูลติดต่อ</small></span><ChevronRight size={18} /></Link>
              <Link href={admin ? "/admin" : "/my-space"} onClick={close}><LayoutDashboard size={21} /><span><strong>{admin ? "Admin studio" : "พื้นที่ของฉัน"}</strong><small>ดูภาพรวมและจัดการรายการของคุณ</small></span><ChevronRight size={18} /></Link>
              <Link href="/favorites" onClick={close}><Heart size={21} /><span><strong>รายการโปรด</strong><small>ที่พักที่คุณบันทึกไว้</small></span><ChevronRight size={18} /></Link>
              <Link href="/bookings" onClick={close}><Bookmark size={21} /><span><strong>การจองของฉัน</strong><small>ติดตามคำขอจองและรายละเอียดที่พัก</small></span><ChevronRight size={18} /></Link>
            </nav>
            <section className="settings-owner-section" aria-label="สำหรับเจ้าของคอนโด">
              <p className="settings-section-label">PROPERTY OWNERS</p>
              <Link href="/list-your-condo" className="settings-owner-cta" onClick={close}><Building2 size={23} /><span><strong>ลงประกาศคอนโดของคุณ</strong><small>ส่งข้อมูลให้ทีมงานตรวจสอบก่อนเผยแพร่</small></span><ArrowUpRight size={18} /></Link>
              <Link href="/dashboard/submissions" className="settings-submissions-link" onClick={close}><ClipboardList size={18} />คำขอลงประกาศของฉัน<ChevronRight size={16} /></Link>
              <Link href="/owner-analytics" className="settings-submissions-link" onClick={close}><Layers3 size={18} />สถิติผู้เข้าชมและดันประกาศ<ChevronRight size={16} /></Link>
            </section>
            {user.role === "ADMIN" && <nav aria-label="เมนูผู้ดูแลระบบ"><Link href={admin ? "/my-space" : "/admin"} onClick={close}><ShieldCheck size={21} /><span><strong>{admin ? "ไปพื้นที่ผู้ใช้" : "เปิด Admin studio"}</strong><small>{admin ? "โปรไฟล์และรายการส่วนตัว" : "จัดการข้อมูลและอนุมัติคำขอ"}</small></span><ChevronRight size={18} /></Link>
            </nav>
            }
            <footer><SignOut /><p>CondoVerse · Your own space.</p></footer>
          </motion.section>
        </motion.div>}
      </AnimatePresence>
    </dialog>, portalTarget)}
  </>;
}
