import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Heart, MapPin, Layers3, ScanLine } from "lucide-react";
import MemberShell from "@/components/account/MemberShell";
import { MemberReveal } from "@/components/account/MemberMotion";
import FavoriteButton from "@/components/account/FavoriteButton";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { publicRoomWhere } from "@/lib/projects";
import "../explore/explore-theme.css";
import "./saved.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "รายการโปรด | CondoVerse" };

export default async function FavoritesPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const requestedType = (await searchParams).type;
  const filter = requestedType === "projects" || requestedType === "rooms" ? requestedType : "all";
  const user = await currentUser();
  if (!user) redirect("/login?callbackUrl=/favorites");
  const favorites = await db.favorite.findMany({
    where: {
      userId: user.id,
      OR: [
        { project: { published: true, status: "ACTIVE" } },
        { room: publicRoomWhere },
      ],
    },
    include: {
      project: true,
      room: { include: { floor: { include: { building: { include: { project: true } } } } } },
    },
    orderBy: { createdAt: "desc" },
  });
  const visible = favorites.filter(item => filter === "all" || (filter === "rooms" ? !!item.roomId : !!item.projectId));
  const cover = favorites[0]?.project || favorites[0]?.room?.floor.building.project;
  return <MemberShell active="/favorites">
    <MemberReveal>
      <div className="collection-breadcrumb"><span>YOUR SPACE</span><span>/</span><span>SAVED COLLECTION</span></div>
      <section className="collection-hero">
        <div className="collection-hero-copy">
          <p className="collection-kicker"><span /> CURATED BY YOU</p>
          <h1>Good places.<br /><em>Great possibilities.</em></h1>
          <p className="collection-description">พื้นที่ที่สะดุดตา เก็บไว้ให้ใกล้ใจ<br />คอลเลกชันคอนโดที่คุณเลือกเอง</p>
          <div className="collection-hero-actions"><Link href="/explore" className="btn">ค้นหาที่พักเพิ่ม <ArrowUpRight size={17} /></Link><span><Heart size={15} /> {favorites.length} รายการที่บันทึก</span></div>
        </div>
        <div className="collection-hero-visual" aria-hidden="true"><img src={cover?.coverImage || "/images/residence.jpg"} alt="" /><div className="collection-photo-shade" /><span className="collection-visual-tag"><ScanLine size={15} /> RESIDENCE COLLECTION</span><div className="collection-orbit"><Heart size={38} strokeWidth={1.3} /></div><div className="collection-visual-caption"><span>YOUR NEXT CHAPTER</span><strong>{cover?.name || "Somewhere you belong."}</strong><span><MapPin size={13} /> {cover?.province || "Discover your own space"}</span></div><span className="collection-corner top" /><span className="collection-corner bottom" /></div>
      </section>
      <section className="saved-collection" aria-labelledby="saved-heading">
        <div className="collection-toolbar"><div><h2 id="saved-heading"><Layers3 size={21} /> รายการโปรดของฉัน <span>{favorites.length}</span></h2><p>ทุกที่ที่คุณอยากกลับมาดูอีกครั้ง</p></div><span className="collection-sort">บันทึกล่าสุดก่อน</span></div>
        <nav className="saved-type-filters" aria-label="ประเภทที่พัก">{[{ key: "all", label: "ทั้งหมด", count: favorites.length }, { key: "projects", label: "โครงการ", count: favorites.filter(item => item.projectId).length }, { key: "rooms", label: "ห้องพัก", count: favorites.filter(item => item.roomId).length }].map(item => <Link key={item.key} href={item.key === "all" ? "/favorites" : `/favorites?type=${item.key}`} aria-current={filter === item.key ? "page" : undefined} scroll={false}>{item.label}<span>{item.count}</span></Link>)}</nav>
        {visible.length ? <div className="saved-residence-grid">
          {visible.map(item => {
            const project = item.project || item.room?.floor.building.project;
            if (!project) return null;
            const href = item.room ? "/rooms/" + item.room.id : "/projects/" + project.slug;
            return <article className="saved-residence-card" key={item.id}>
              <div className="saved-cover">
                <Link href={href} tabIndex={-1} aria-hidden="true"><img src={project.coverImage} alt="" loading="lazy" /></Link>
                <span className="saved-kind">{item.room ? "ห้องพัก" : "โครงการ"}</span>
                <FavoriteButton projectId={item.projectId || undefined} roomId={item.roomId || undefined} initialSaved />
              </div>
              <Link className="saved-details" href={href}>
                <p><MapPin size={14} /> {project.province}</p>
                <h3>{project.name}{item.room ? " · " + item.room.roomNumber : ""}</h3>
                <span>ดูรายละเอียด <ArrowUpRight size={18} /></span>
              </Link>
            </article>;
          })}
        </div> : <div className="saved-empty"><Heart size={42} strokeWidth={1.3} /><h2>{favorites.length ? "ยังไม่มีรายการในหมวดนี้" : "เริ่มคอลเลกชันในแบบของคุณ"}</h2><p>กดหัวใจบนโครงการหรือห้องพักที่สนใจ แล้วกลับมาดูได้ที่นี่</p><Link href={favorites.length ? "/favorites" : "/explore"} className="btn">{favorites.length ? "ดูรายการทั้งหมด" : "สำรวจคอนโด"} <ArrowUpRight size={18} /></Link></div>}
      </section>
    </MemberReveal>
  </MemberShell>;
}
