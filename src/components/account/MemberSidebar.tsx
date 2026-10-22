"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Bookmark, ChevronRight, Clock3, Compass, Heart, House, PanelLeftClose, PanelLeftOpen, UserRound } from "lucide-react";
import Avatar from "./Avatar";

const links = [
  { href: "/my-space", label: "พื้นที่ของฉัน", subtitle: "Your space", icon: House },
  { href: "/profile", label: "โปรไฟล์", subtitle: "Profile", icon: UserRound },
  { href: "/favorites", label: "รายการโปรด", subtitle: "Saved collection", icon: Heart },
  { href: "/bookings", label: "การจอง", subtitle: "Reservations", icon: Bookmark },
  { href: "/recent", label: "ดูล่าสุด", subtitle: "Recently viewed", icon: Clock3 },
];

export default function MemberSidebar({ active, user }: { active: string; user: { name: string; avatar: string | null } | null }) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  return <aside className={`member-navigation member-sidebar ${open ? "is-open" : ""} ${collapsed ? "is-collapsed" : ""}`}>
    <button className="member-sidebar-toggle" aria-expanded={open} aria-controls="member-sidebar-content" onClick={() => setOpen(!open)}><span><UserRound size={17} />{links.find(link => link.href === active)?.label || "พื้นที่ของฉัน"}</span>{open ? <PanelLeftClose size={19} /> : <PanelLeftOpen size={19} />}</button>
    <div id="member-sidebar-content" className="member-sidebar-content">
      <div className="member-sidebar-heading"><span>YOUR SPACE</span><button type="button" className="member-sidebar-collapse" aria-label={collapsed ? "ขยายเมนูด้านข้าง" : "ย่อเมนูด้านข้าง"} title={collapsed ? "ขยายเมนู" : "ย่อเหลือไอคอน"} aria-expanded={!collapsed} aria-controls="member-sidebar-links" onClick={() => setCollapsed(!collapsed)}>{collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button></div>
      {user && <Link href="/profile" className="member-sidebar-user" aria-label={`โปรไฟล์ ${user.name}`} title={user.name}><Avatar name={user.name} avatar={user.avatar} /><span><strong>{user.name}</strong><small>CondoVerse member</small></span><ChevronRight size={14} /></Link>}
      <nav id="member-sidebar-links" aria-label="พื้นที่ส่วนตัว">{links.map(({ href, label, subtitle, icon: Icon }) => <Link key={href} href={href} title={label} aria-label={label} aria-current={active === href ? "page" : undefined} onClick={() => setOpen(false)}><Icon size={19} /><span><strong>{label}</strong><small>{subtitle}</small></span><ChevronRight size={14} /></Link>)}</nav>
      {/* <Link href="/explore" className="member-sidebar-discover"><span className="member-sidebar-discover-icon"><Compass size={28} strokeWidth={1.3} /><ArrowUpRight size={17} /></span><strong>Find your next place.</strong><span>ค้นพบคอนโดในแบบของคุณ</span><span className="member-sidebar-discover-action">สำรวจที่พัก <ArrowUpRight size={14} /></span></Link> */}
      <p className="member-sidebar-caption">A NEW DIMENSION OF LIVING</p>
    </div>
  </aside>;
}
