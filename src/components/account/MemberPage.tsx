import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Bookmark, Clock3, Compass, Heart, MapPin, Sparkles, UserRound } from "lucide-react";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { publicRoomWhere } from "@/lib/projects";
import { money, pretty } from "@/lib/format";
import MemberShell from "./MemberShell";
import { MemberReveal } from "./MemberMotion";
import Avatar from "./Avatar";
import ProfileEditor from "./ProfileEditor";
import { CancelBooking } from "./AccountActions";
import CheckoutTriggerButton from "./CheckoutTriggerButton";
import { bookingDepositAmount } from "@/lib/payments";

const pages = {
  profile: { path: "/profile", kicker: "A LITTLE MORE YOU", title: "Your profile.", accent: "Your own space.", description: "ให้ทุกการค้นพบเริ่มต้นจากคุณ ดูแลโปรไฟล์และข้อมูลติดต่อของคุณได้ที่นี่", icon: UserRound },
  overview: { path: "/my-space", kicker: "WELCOME TO YOUR SPACE", title: "A place to begin.", accent: "A place to belong.", description: "คอนโดที่ชอบ การจองที่รอ และพื้นที่ใหม่ที่อยากค้นพบ รวมไว้ในพื้นที่ของคุณ", icon: Sparkles },
  bookings: { path: "/bookings", kicker: "YOUR NEXT CHAPTER", title: "Your reservations.", accent: "Closer to home.", description: "ติดตามคำขอจองและรายละเอียดที่พัก เพื่อก้าวต่อไปสู่พื้นที่ที่เป็นคุณ", icon: Bookmark },
  recent: { path: "/recent", kicker: "CONTINUE YOUR DISCOVERY", title: "A second look.", accent: "A new possibility.", description: "กลับมาดูโครงการและห้องพักที่คุณเพิ่งสำรวจ แล้วเลือกพื้นที่ที่ใช่อีกครั้ง", icon: Clock3 },
};
export default async function MemberPage({ section, confirmed }: { section: keyof typeof pages; confirmed?: string }) {
  const config = pages[section];
  const user = await currentUser();
  if (!user) redirect(`/login?callbackUrl=${encodeURIComponent(config.path + (confirmed ? `?confirmed=${encodeURIComponent(confirmed)}` : ""))}`);
  const publicTargets = { OR: [{ project: { published: true, status: "ACTIVE" } }, { room: publicRoomWhere }] };
  const [favoriteCount, bookingCount, recent, bookings] = await Promise.all([
    db.favorite.count({ where: { userId: user.id, ...publicTargets } }),
    db.booking.count({ where: { userId: user.id } }),
    db.recentView.findMany({ where: { userId: user.id, ...publicTargets }, include: { project: true, room: { include: { floor: { include: { building: { include: { project: true } } } } } } }, orderBy: { viewedAt: "desc" }, take: 12 }),
    section === "bookings" || section === "overview" ? db.booking.findMany({ where: { userId: user.id }, include: { room: { include: { floor: { include: { building: { include: { project: true } } } } } } }, orderBy: { createdAt: "desc" }, ...(section === "overview" ? { take: 3 } : {}) }) : Promise.resolve([]),
  ]);
  const Icon = config.icon;
  return <MemberShell active={config.path}>
    <section className="member-hero">
      <MemberReveal><p className="eyebrow">{config.kicker}</p><h1>{config.title}<br /><em>{config.accent}</em></h1><p className="member-description">{config.description}</p><span className="member-welcome"><span /> สวัสดี, {user.name}</span></MemberReveal>
      <div className="member-hero-art" aria-hidden="true"><div className="member-orbit-ring" /><div className="member-orbit-ring second" /><div className="member-orbit-core"><Icon size={52} strokeWidth={1.2} /></div><span className="member-orbit-label">MAKE ROOM FOR YOU</span><i className="member-orbit-star" /></div>
    </section>
    <MemberReveal className="member-stats">{[
      { href: "/favorites", label: "คอนโดที่บันทึกไว้", value: favoriteCount, icon: Heart },
      { href: "/bookings", label: "การจองของฉัน", value: bookingCount, icon: Bookmark },
      { href: "/recent", label: "ที่พักที่ดูล่าสุด", value: recent.length, icon: Clock3 },
    ].map(({ href, label, value, icon: StatIcon }) => <Link href={href} key={href}><StatIcon size={20} /><div><strong>{value.toString().padStart(2, "0")}</strong><span>{label}</span></div><ArrowUpRight size={18} /></Link>)}</MemberReveal>
    {section === "profile" && <MemberReveal className="member-profile-grid"><ProfileEditor user={user} /><aside className="member-identity-card"><span className="eyebrow">YOUR CONDOVERSE ID</span><Avatar name={user.name} avatar={user.avatar} /><h2>{user.name}</h2><p>CondoVerse member</p><div className="member-id-divider" /><span>พื้นที่ใหม่ ๆ กำลังรอคุณอยู่</span><p>บันทึกที่พักที่ชอบ แล้วค่อย ๆ ค้นหามุมที่เรียกว่าบ้าน</p><Link href="/explore">ออกไปค้นพบ <ArrowUpRight size={17} /></Link><span className="member-id-footer">EXPLORE · SAVE · BELONG</span></aside></MemberReveal>}
    {section === "overview" && <MemberReveal><Link href="/explore" className="member-discovery"><div><p className="eyebrow">A NEW PERSPECTIVE</p><h2>Somewhere new.<br /><em>Something you.</em></h2><p>เปิดมุมมองใหม่ แล้วค้นพบคอนโดที่เหมาะกับชีวิตคุณ</p><span>สำรวจคอลเลกชัน <ArrowUpRight size={18} /></span></div><Compass size={125} strokeWidth={0.6} /></Link></MemberReveal>}
    {(section === "bookings" || section === "overview") && <MemberReveal className="member-section">
      <div className="saved-heading"><h2>การจองของฉัน</h2>{section === "overview" && <Link href="/bookings">ดูทั้งหมด <ArrowUpRight size={15} /></Link>}</div>
      {confirmed && bookings.some(booking => booking.id === confirmed) && <p className="member-notice" role="status">Your reservation request has been received. ทีมงานจะตรวจสอบและติดต่อกลับ</p>}
      <div className="member-bookings">{bookings.map(booking => {
        const project = booking.room.floor.building.project;
        const deposit = booking.depositAmount || bookingDepositAmount(booking.transactionType);
        const canPay = booking.paymentStatus !== "PAID" && (booking.status === "PENDING" || booking.status === "APPROVED");
        return <article className="member-booking" key={booking.id}><Link href={`/rooms/${booking.room.id}`}><img src={project.coverImage} alt={project.name} /></Link><div><div className="member-booking-meta"><span><MapPin size={13} /> {project.province}</span><span className={`member-status status-${booking.status.toLowerCase()}`}>{pretty(booking.status)}</span></div><Link href={`/rooms/${booking.room.id}`}><h3>{project.name} · {booking.room.roomNumber}</h3></Link><p>{booking.room.floor.building.name} · {booking.room.floor.name}</p><div className="member-booking-meta"><strong>{money(String(booking.price))}{booking.transactionType === "RENT" ? " / เดือน · เช่า" : " · ซื้อ"}</strong><span>{booking.paymentStatus === "PAID" ? "ชำระมัดจำแล้ว" : booking.createdAt.toLocaleDateString("th-TH")}</span></div><div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "10px", alignItems: "center" }}><Link href={`/bookings/${booking.id}/contract`} className="btn light" style={{ padding: "8px 14px", fontSize: "0.85rem" }}>ดูสัญญา / พิมพ์ใบจอง</Link>{canPay && <CheckoutTriggerButton purpose="BOOKING_DEPOSIT" referenceId={booking.id} label={`ชำระมัดจำ ฿${deposit.toLocaleString()}`} className="btn" />}{booking.status === "PENDING" && <CancelBooking id={booking.id} />}</div></div></article>;
      })}</div>
      {!bookings.length && <div className="saved-empty"><Bookmark size={36} /><h2>ก้าวแรกสู่ที่พักใหม่ของคุณ</h2><p>เมื่อคุณส่งคำขอจอง สามารถกลับมาติดตามสถานะได้ที่นี่</p><Link href="/explore" className="btn">ค้นหาที่พัก <ArrowUpRight size={16} /></Link></div>}
    </MemberReveal>}
    {section === "recent" && <MemberReveal className="member-section"><div className="saved-heading"><h2>ที่พักที่ดูล่าสุด</h2><span>12 รายการล่าสุด</span></div><div className="saved-residence-grid">{recent.map(item => {
      const project = item.project || item.room?.floor.building.project;
      if (!project) return null;
      return <Link className="saved-residence-card" key={item.id} href={item.room ? `/rooms/${item.room.id}` : `/projects/${project.slug}`}><div className="saved-cover"><img src={project.coverImage} alt={project.name} loading="lazy" /></div><div className="saved-details"><p><MapPin size={14} />{project.province}</p><h3>{project.name}{item.room ? ` · ${item.room.roomNumber}` : ""}</h3><span>กลับไปดูอีกครั้ง <ArrowUpRight size={18} /></span></div></Link>;
    })}</div>{!recent.length && <div className="saved-empty"><Clock3 size={36} /><h2>การค้นพบครั้งใหม่ เริ่มได้เลย</h2><p>ที่พักที่คุณเปิดดูจะปรากฏที่นี่ เพื่อให้กลับมาค้นหาต่อได้ง่ายขึ้น</p><Link href="/explore" className="btn">สำรวจคอนโด <ArrowUpRight size={16} /></Link></div>}</MemberReveal>}
  </MemberShell>;
}
