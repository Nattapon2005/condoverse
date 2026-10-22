import Avatar from "@/components/account/Avatar";
import AccountSettings from "@/components/account/AccountSettings";
import ProfileEditor from "@/components/account/ProfileEditor";
import MySubmissions from "@/components/account/MySubmissions";
import Link from "next/link";
import { DashboardInsights } from "@/components/account/DashboardInsights";
import { redirect, notFound } from "next/navigation";
import {
  CancelBooking,
  SignOut,
} from "@/components/account/AccountActions";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { money, pretty } from "@/lib/format";
import {
  ArrowUpRight,
  Bookmark,
  House,
  UserRound,
  Heart,
  Clock,
  ClipboardList,
  Box, Compass, Plus, Search, Bell, ArrowRight, MapPin,
} from "lucide-react";
import "@/components/account/account.css";
import "@/components/account/dashboard-community.css";
export const dynamic = "force-dynamic";
export default async function Dashboard({
  params,
  searchParams,
}: {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<{ confirmed?: string }>;
}) {
  const section = (await params).section?.[0] || "overview";
  if (
    !["overview", "bookings", "favorites", "profile", "recent", "submissions"].includes(
      section,
    )
  )
    notFound();
  const user = await currentUser();
  if (!user)
    redirect(
      `/login?callbackUrl=/dashboard/${section === "overview" ? "" : section}`,
    );
  if (section === "favorites" && user.role === "USER") redirect("/favorites");
  const confirmed = (await searchParams).confirmed;
  if (user.role === "USER" && section !== "submissions") {
    const destination = section === "overview" ? "/my-space" : `/${section}`;
    redirect(destination + (section === "bookings" && confirmed ? `?confirmed=${encodeURIComponent(confirmed)}` : ""));
  }
  const submissions = section === "submissions" ? await db.condoSubmission.findMany({
    where: { ownerId: user.id }, orderBy: { createdAt: "desc" },
    select: { id: true, projectName: true, status: true, reviewNote: true, createdAt: true },
  }) : [];
  const bookings = await db.booking.findMany({
    where: { userId: user.id },
    include: {
      room: {
        include: {
          floor: { include: { building: { include: { project: true } } } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  const favorites = await db.favorite.findMany({
    where: { userId: user.id },
    include: {
      project: true,
      room: {
        include: {
          floor: { include: { building: { include: { project: true } } } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  const recent = await db.recentView.findMany({
    where: { userId: user.id },
    include: {
      project: true,
      room: {
        include: {
          floor: { include: { building: { include: { project: true } } } },
        },
      },
    },
    orderBy: { viewedAt: "desc" },
    take: 12,
  });
  const nav = [
    ["overview", "Overview", House],
    ["bookings", "My reservations", Bookmark],
    ["favorites", "Saved residences", Heart],
    ["recent", "Recently viewed", Clock],
    ["submissions", "คำขอลงประกาศของฉัน", ClipboardList],
    ["profile", "My profile", UserRound],
  ] as const;
  return (
    <div className="resident-workspace">
      <nav className="resident-rail" aria-label="Quick navigation">
        <Link href="/" className="resident-logo" aria-label="CondoVerse home"><Box size={27} /></Link>
        <Link href="/dashboard" aria-label="Dashboard" className="selected"><House size={22} /></Link>
        <Link href="/explore" aria-label="Explore residences"><Compass size={23} /></Link>
        <Link href="/dashboard/favorites" aria-label="Saved residences"><Heart size={22} /></Link>
        <Link href="/list-your-condo" aria-label="List your condo"><Plus size={25} /></Link>
        <Link href="/dashboard/profile" className="resident-rail-avatar" aria-label="My profile"><Avatar name={user.name} avatar={user.avatar} /></Link>
      </nav>
      <header className="resident-topbar">
        <Link href="/dashboard" className="resident-wordmark">CONDOVERSE <span>YOUR LIVING SPACE</span></Link>
        <Link href="/explore" className="resident-discover"><Search size={17} /><span>Discover your next residence</span><ArrowUpRight size={15} /></Link>
        <div className="resident-header-actions"><Link href="/dashboard/bookings" aria-label="My reservations"><Bell size={19} /></Link><AccountSettings user={user} variant="avatar" /></div>
      </header>
      <main className="account-layout">
        <aside className="account-nav">
          <p className="eyebrow">YOUR CONDOVERSE</p>
          {nav.map(([key, label, Icon]) => (
            <Link
              key={key}
              className={key === section ? "active" : ""}
              aria-current={key === section ? "page" : undefined}
              href={key === "overview" ? "/dashboard" : `/dashboard/${key}`}
            >
              <Icon size={17} />
              {label}
            </Link>
          ))}
          <Link href="/list-your-condo">
            <House size={17} />
            ลงคอนโด / คำขอของฉัน
          </Link>
          {user.role === "ADMIN" && (
            <Link href="/admin">
              Open admin studio <ArrowUpRight size={16} />
            </Link>
          )}
          <div className="resident-nav-help"><Compass size={25} /><h3>Find your place.</h3><p>อีกมุมมองของการอยู่อาศัย<br />เริ่มต้นได้ที่นี่</p><Link href="/explore">Explore residences <ArrowUpRight size={15} /></Link></div>
          <SignOut />
        </aside>
        <section className="account-content">
          <p className="eyebrow">
            {section === "overview"
              ? "YOUR PERSONAL SPACE / OVERVIEW"
              : "YOUR CONDOVERSE"}
          </p>
          <h1>
            {section === "overview"
              ? `Welcome, ${user.name.split(" ")[0]}.`
              : nav.find((n) => n[0] === section)?.[1]}
          </h1>
          {confirmed && bookings.some((b) => b.id === confirmed) && (
            <div className="notice" role="status">
              Your reservation request has been received. The residence team
              will review it and contact you.
            </div>
          )}
          {section === "overview" && (
            <>
              <p className="muted">
                Your favourite places, and the next steps to make one yours.
              </p>
              <div className="account-stats">
                <Link href="/dashboard/bookings">
                  <strong>{bookings.length}</strong>
                  <span>
                    Reservations <ArrowUpRight size={16} />
                  </span>
                </Link>
                <Link href="/dashboard/favorites">
                  <strong>{favorites.length}</strong>
                  <span>
                    Saved residences <ArrowUpRight size={16} />
                  </span>
                </Link>
                <Link href="/dashboard/recent">
                  <strong>{recent.length}</strong>
                  <span>
                    Recently viewed <ArrowUpRight size={16} />
                  </span>
                </Link>
              </div>
              <section className="resident-hero">
                <div><span className="resident-pill">A NEW PERSPECTIVE ON LIVING</span><h2>Find a place.<br />Make it yours.</h2><p>ค้นพบคอนโดที่ใช่ สำรวจพื้นที่ในมุมมองใหม่<br />และเริ่มต้นบทต่อไปของคุณ</p><Link href="/explore" className="btn">Explore residences <ArrowRight size={16} /></Link></div>
                <span className="resident-hero-caption"><MapPin size={14} /> Your next chapter starts here</span>
              </section>
              <DashboardInsights bookings={bookings} />
              <h2>Your latest reservations</h2>
            </>
          )}
          {["overview", "bookings"].includes(section) && (
            <div className="stack">
              {(section === "overview" ? bookings.slice(0, 3) : bookings).map(
                (b) => {
                  const p = b.room.floor.building.project;
                  return (
                    <article className="booking-card" key={b.id}>
                      <img src={p.coverImage} alt={p.name} />
                      <div>
                        <div className="row between wrap">
                          <p className="eyebrow">{p.province}</p>
                          <span className={`badge ${b.status}`}>
                            {pretty(b.status)}
                          </span>
                        </div>
                        <Link href={`/rooms/${b.room.id}`}>
                          <h3>
                            {p.name} · {b.room.roomNumber}
                          </h3>
                        </Link>
                        <p className="muted">
                          {b.room.floor.building.name} · {b.room.floor.name}
                        </p>
                        <div className="row between wrap">
                          <span>{money(String(b.price))}{b.transactionType === "RENT" ? " / เดือน · เช่า" : " · ซื้อ"}</span>
                          <span className="muted">
                            {b.createdAt.toLocaleDateString("en-GB")}
                          </span>
                        </div>
                        {b.status === "PENDING" && <CancelBooking id={b.id} />}
                      </div>
                    </article>
                  );
                },
              )}
              {!bookings.length && (
                <div className="empty">
                  <h2>Your next chapter awaits.</h2>
                  <p className="muted">
                    Explore the collection to find a place that speaks to you.
                  </p>
                  <Link href="/explore" className="btn">
                    Find a residence
                  </Link>
                </div>
              )}
            </div>
          )}
          {["favorites", "recent"].includes(section) && (
            <div className="saved-grid">
              {(section === "favorites" ? favorites : recent).map((item) => {
                const p = item.project || item.room?.floor.building.project;
                if (!p) return null;
                const href = item.room
                  ? `/rooms/${item.room.id}`
                  : `/projects/${p.slug}`;
                return (
                  <Link key={item.id} href={href} className="saved-card">
                    <img src={p.coverImage} alt={p.name} />
                    <p className="eyebrow">{p.province}</p>
                    <h3>
                      {p.name}
                      {item.room ? ` · ${item.room.roomNumber}` : ""}
                    </h3>
                    <p className="row between muted">
                      View residence <ArrowUpRight size={17} />
                    </p>
                  </Link>
                );
              })}
              {(section === "favorites" ? favorites : recent).length === 0 && (
                <div className="empty">
                  <p>No residences here yet.</p>
                  <Link className="btn light" href="/explore">
                    Explore the collection
                  </Link>
                </div>
              )}
            </div>
          )}
          {section === "submissions" && <MySubmissions submissions={submissions} />}
          {section === "profile" && (
            <ProfileEditor user={user} />
          )}
        </section>
        <aside className="resident-profile" aria-label="Your account summary">
          <div className="resident-profile-heading"><span>MY SPACE</span><AccountSettings user={user} /></div>
          <AccountSettings user={user} variant="avatar" className="resident-avatar" />
          <h2>{user.name}</h2><p className="resident-role">{user.role === "ADMIN" ? "Administrator" : "CondoVerse member"}</p>
          <Link href="/dashboard/profile" className="resident-profile-edit">Manage profile <ArrowUpRight size={14} /></Link>
          <div className="resident-side-heading"><h3>Recently explored</h3><Link href="/dashboard/recent">View all</Link></div>
          <div className="resident-recent-list">{recent.slice(0, 4).map(item => {
            const project = item.project || item.room?.floor.building.project;
            if (!project) return null;
            return <Link key={item.id} href={item.room ? `/rooms/${item.room.id}` : `/projects/${project.slug}`}><img src={project.coverImage} alt="" /><span><strong>{project.name}</strong><small>{project.province}</small></span><ArrowUpRight size={14} /></Link>;
          })}{!recent.length && <div className="resident-side-empty"><Compass size={25} /><p>พื้นที่ที่คุณสนใจจะอยู่ตรงนี้<br />เริ่มสำรวจคอนโดที่เหมาะกับคุณ</p><Link href="/explore">Discover residences <ArrowRight size={14} /></Link></div>}</div>
          <div className="resident-side-heading"><h3>Your collection</h3><Heart size={17} /></div>
          <Link href="/dashboard/favorites" className="resident-saved-summary"><span>Saved residences<small>เก็บพื้นที่ที่ใช่ไว้ในคอลเลกชัน</small></span><strong>{favorites.length}</strong></Link>
          <Link href="/list-your-condo" className="resident-list-cta"><Plus size={21} /><span>Share your residence<small>ลงประกาศคอนโดของคุณ</small></span><ArrowUpRight size={15} /></Link>
          <p className="resident-copyright">© {new Date().getFullYear()} CondoVerse<br />Explore real living, anywhere.</p>
        </aside>
      </main>
    </div>
  );
}
