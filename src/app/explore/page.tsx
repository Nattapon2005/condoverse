import { Header, Footer } from "@/components/Header";
import FilterSelect from "@/components/explore/FilterSelect";
import ProjectCard from "@/components/ProjectCard";
import { getProjects, publicRoomWhere } from "@/lib/projects";
import { db } from "@/lib/db";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, SlidersHorizontal, Globe2, Search, Heart, Box, KeyRound } from "lucide-react";
import "../residences.css";
import "./explore-theme.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "The residence collection" };
export default async function Explore({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const q = await searchParams;
  const all = await getProjects();
  const types = await db.roomType.findMany({
    select: { id: true, name: true, bedrooms: true, sizeSqm: true },
    orderBy: { name: "asc" },
  });
  let projects = all.filter((p) => !q.location || p.province === q.location);
  if (q.price || q.bedrooms || q.type || q.available) {
    const price = Number(q.price),
      bedrooms = Number(q.bedrooms);
    const rooms = await db.room.findMany({
      where: {
        ...publicRoomWhere,
        ...(q.available ? { status: "AVAILABLE" } : {}),
        ...(q.price && Number.isFinite(price) ? { price: { lte: price } } : {}),
        ...(q.type ? { roomTypeId: q.type } : {}),
        ...(q.bedrooms && Number.isFinite(bedrooms)
          ? { roomType: { bedrooms } }
          : {}),
      },
      select: {
        floor: { select: { building: { select: { projectId: true } } } },
      },
    });
    const ids = new Set(rooms.map((r) => r.floor.building.projectId));
    projects = projects.filter((p) => ids.has(p.id));
  }
  const destinations = Array.from(new Set(all.map(p => p.province))).slice(0, 4);
  const hero = all[0];
  const filtered = !!(q.location || q.price || q.bedrooms || q.type || q.available);
  return (
    <div className="explore-universe">
      <Header />
      <main className="shell page-section">
        <section className="explore-hero">
          <div className="explore-hero-copy"><p className="eyebrow">A NEW DIMENSION OF LIVING</p><h1>Discover. Explore.<br />Find <em>your place.</em></h1><p>เปิดมุมมองใหม่ของการอยู่อาศัย สำรวจคอนโดที่คุณชอบ<br />สัมผัสพื้นที่ในแบบ 3D และค้นพบบ้านที่เป็นคุณ</p><a href="#residences" className="btn">Explore residences <ArrowUpRight size={17} /></a><Link href="/" className="explore-earth-link"><Globe2 size={17} /> Explore on Earth</Link></div>
          <div className="explore-hero-art"><div className="explore-orbit" /><Link href={hero ? `/projects/${hero.slug}` : "#residences"} className="explore-hero-image"><img src={hero?.coverImage || "/images/auth-sunset-residence.webp"} alt={hero ? `${hero.name}, ${hero.province}` : "CondoVerse residences"} fetchPriority="high" /></Link><div className="explore-floating-label"><Box size={23} /><span>LIVE BEYOND<br /><strong>THE ORDINARY</strong></span></div>{hero && <Link className="explore-hero-location" href={`/projects/${hero.slug}`}><span>{hero.province}<strong>{hero.name}</strong></span><ArrowUpRight size={20} /></Link>}</div>
        </section>
        <section className="explore-overview" aria-label="Collection overview"><h2><Globe2 size={22} /> The CondoVerse collection</h2><div><span>Curated projects<strong>{all.length.toLocaleString()}<i>+</i></strong></span><span>Destinations<strong>{new Set(all.map(p => p.province)).size.toLocaleString()}<i>+</i></strong></span><span>Residences<strong>{all.reduce((sum,p) => sum + (p.roomCount || 0),0).toLocaleString()}</strong></span><span>Available residences<strong>{all.reduce((sum,p) => sum + (p.availableRoomCount || 0),0).toLocaleString()}</strong></span></div></section>
        <section id="residences" className="explore-listings">
        <div className="collection-heading">
          <div>
            <p className="eyebrow">SPACES WORTH DISCOVERING</p>
            <h1>
              <em>Explore</em> extraordinary residences.
            </h1>
          </div>
          <p className="muted">
            Considered spaces. Connected neighbourhoods.
            <br />
            Discover a home that feels like you.
          </p>
        </div>
        <nav className="explore-location-tabs" aria-label="Browse by destination"><Link href="/explore#residences" aria-current={!filtered ? "page" : undefined}>All residences</Link>{destinations.map(location => <Link key={location} href={`/explore?location=${encodeURIComponent(location)}#residences`} aria-current={q.location === location ? "page" : undefined}>{location}</Link>)}</nav>
        <form className="filter-bar collection-filters" action="/explore" method="get">
          <FilterSelect key={"location-" + (q.location || "")} name="location" label="Location" icon="location" defaultValue={q.location || ""}
            options={[{ value: "", label: "Anywhere", description: "Explore every destination" }, ...Array.from(new Set(all.map(p => p.province))).sort().map(value => ({ value, label: value }))]} />
          <FilterSelect key={"price-" + (q.price || "")} name="price" label="Price up to" icon="price" defaultValue={q.price || ""}
            options={[{ value: "", label: "Any price", description: "Find a home at every budget" }, { value: "5000000", label: "฿5 million", description: "Up to ฿5,000,000" }, { value: "10000000", label: "฿10 million", description: "Up to ฿10,000,000" }, { value: "20000000", label: "฿20 million", description: "Up to ฿20,000,000" }]} />
          <FilterSelect key={"bedrooms-" + (q.bedrooms || "")} name="bedrooms" label="Bedrooms" icon="bedrooms" defaultValue={q.bedrooms || ""}
            options={[{ value: "", label: "Any bedrooms", description: "Room for every lifestyle" }, { value: "1", label: "1 bedroom" }, { value: "2", label: "2 bedrooms" }, { value: "3", label: "3 bedrooms" }]} />
          <FilterSelect key={"type-" + (q.type || "")} name="type" label="Room type" icon="type" defaultValue={q.type || ""}
            options={[{ value: "", label: "All types", description: "Discover every layout" }, ...types.map(t => ({ value: t.id, label: t.name, description: t.bedrooms + " bed · " + t.sizeSqm + " m²" }))]} />
          <label className="availability-filter">
            <input
              type="checkbox"
              name="available"
              value="1"
              defaultChecked={!!q.available}
            />{" "}
            Available only
          </label>
          <button className="btn" type="submit">
            <SlidersHorizontal size={16} /> Apply
          </button>
        </form>
        <div className="row between collection-count">
          <p>
            {projects.length} extraordinary{" "}
            {projects.length === 1 ? "address" : "addresses"}
          </p>
          {filtered && <Link href="/explore#residences" className="explore-reset">Clear filters</Link>}
          <Link href="/" className="row muted">
            Explore on Earth <ArrowRight size={16} />
          </Link>
        </div>
        <h2 className="eyebrow collection-label">Residences</h2>
        <div className="project-grid">
          {projects.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
        {!projects.length && (
          <div className="empty">
            <h2>A little further afield?</h2>
            <p className="muted">
              Try broadening your search to find more residences.
            </p>
            <Link href="/explore" className="btn light">
              Clear filters
            </Link>
          </div>
        )}
        </section>
        <section className="explore-how"><p className="eyebrow">YOUR NEXT CHAPTER</p><h2>A better way to <em>find your home.</em></h2><p>จากแรงบันดาลใจ สู่พื้นที่ที่ใช่สำหรับคุณ</p><div className="explore-step-grid">{[
          { icon: Search, title: "Discover your neighbourhood", text: "เลือกทำเล งบประมาณ และรูปแบบห้อง เพื่อค้นหาพื้นที่ที่ตอบโจทย์ชีวิตคุณ", href: "#residences", label: "Find a residence" },
          { icon: Box, title: "See a different perspective", text: "สำรวจโครงการบนโลกแบบอินเทอร์แอคทีฟ และเปิดชมพื้นที่ 3D ในโครงการที่รองรับ", href: "/", label: "Explore on Earth" },
          { icon: Heart, title: "Keep your favourites close", text: "บันทึกโครงการที่สนใจไว้ในคอลเลกชัน แล้วกลับมาดูอีกครั้งได้ทุกเมื่อ", href: "/favorites", label: "Your saved residences" },
          { icon: KeyRound, title: "Take the next step", text: "เลือกห้องที่ถูกใจ ส่งคำขอจอง และติดตามความคืบหน้าผ่านพื้นที่ส่วนตัวของคุณ", href: "/bookings", label: "My reservations" },
        ].map(({icon: Icon, title, text, href, label},index) => <Link className="explore-step" key={title} href={href}><span className="explore-step-number">0{index+1}</span><Icon size={25} /><h3>{title}</h3><p>{text}</p><span className="explore-step-action">{label} <ArrowUpRight size={15} /></span></Link>)}</div></section>
        {!!destinations.length && <section className="explore-destinations"><p className="eyebrow">FIND YOUR EVERYDAY ESCAPE</p><h2><em>Browse by</em> destination.</h2><p>ต่างทำเล ต่างเสน่ห์ ค้นพบมุมที่คุณอยากเรียกว่าบ้าน</p><div className="explore-destination-grid">{destinations.map((location,index) => { const place = all.find(p => p.province === location)!; return <Link key={location} href={`/explore?location=${encodeURIComponent(location)}#residences`} className={`explore-destination explore-destination-${index}`}><img src={place.coverImage} alt={`Residences in ${location}`} loading="lazy" /><div><span>{all.filter(p=>p.province === location).length} projects</span><h3>{location}</h3></div><ArrowUpRight size={24} /></Link>; })}</div></section>}
        <section className="explore-owner"><p className="eyebrow">MORE POSSIBILITIES, ONE PLACE</p><h2>Your residence.<br /><em>Someone’s next chapter.</em></h2><p>มีคอนโดที่อยากแบ่งปัน? ส่งข้อมูลโครงการให้ทีมงานตรวจสอบ<br />และเปิดโอกาสให้คนที่กำลังมองหาค้นพบพื้นที่ของคุณ</p><Link href="/list-your-condo" className="btn">ลงประกาศคอนโด <ArrowUpRight size={17} /></Link><Link href="/my-space" className="explore-owner-secondary">Go to your personal space <ArrowRight size={16} /></Link></section>
      </main>
      <Footer />
    </div>
  );
}
