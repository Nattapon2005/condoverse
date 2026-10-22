import { db } from "@/lib/db";
import { requireAdminPage } from "@/lib/auth";
import Link from "next/link";
import { ArrowUpRight, Plus, Building2, Sparkles, Clock3, DoorOpen } from "lucide-react";
import { money, pretty } from "@/lib/format";
import PortfolioCharts from "@/components/admin/PortfolioCharts";
export default async function Admin() {
  await requireAdminPage();
  const now = new Date();
  const thaiNow = new Date(now.getTime() + 7 * 3600000);
  const monthStart = (offset: number) => new Date(Date.UTC(thaiNow.getUTCFullYear(), thaiNow.getUTCMonth() + offset, 1) - 7 * 3600000);
  const [activity, locations] = await Promise.all([
    Promise.all(Array.from({ length: 6 }, async (_, index) => {
      const start = monthStart(index - 5), end = monthStart(index - 4);
      const [bookings, submissions] = await Promise.all([
        db.booking.count({ where: { createdAt: { gte: start, lt: end } } }),
        db.condoSubmission.count({ where: { createdAt: { gte: start, lt: end } } }),
      ]);
      return { label: start.toLocaleDateString("th-TH", { month: "short", year: "2-digit", timeZone: "Asia/Bangkok" }), bookings, submissions };
    })),
    db.project.groupBy({ by: ["country", "province"], _count: true, orderBy: { _count: { province: "desc" } }, take: 5 }),
  ]);
  const [projects, buildings, rooms, statuses, pending, submissions, bookings] =
    await Promise.all([
      db.project.count(),
      db.building.count(),
      db.room.count(),
      db.room.groupBy({ by: ["status"], _count: true }),
      db.booking.count({ where: { status: "PENDING" } }),
      db.condoSubmission.count({ where: { status: "PENDING" } }),
      db.booking.findMany({
        take: 6,
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { name: true } },
          room: {
            include: {
              floor: { include: { building: { include: { project: true } } } },
            },
          },
        },
      }),
    ]);
  const available = statuses.find((s) => s.status === "AVAILABLE")?._count || 0;
  const reserved = statuses.find((s) => s.status === "RESERVED")?._count || 0;
  const sold = statuses.find((s) => s.status === "SOLD")?._count || 0;
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="eyebrow">CONDOVERSE / COMMAND CENTER</p>
          <h1>Dashboard<span className="studio-dot">.</span></h1>
          <p className="muted">ภาพรวมโครงการ ที่อยู่อาศัย และคำขอล่าสุดจากฐานข้อมูล</p>
        </div>
        <Link href="/admin/projects" className="btn">
          <Plus size={17} />
          Manage projects
        </Link>
      </div>
      <div className="admin-stat-grid">
        {[
          [projects, "Projects", "projects"],
          [buildings, "Buildings", "buildings"],
          [rooms, "Residences", "rooms"],
          [pending, "Pending requests", "bookings"],
          [submissions, "Condo submissions", "submissions"],
        ].map(([n, label, route]) => (
          <Link key={label} href={`/admin/${route}`}>
            <span>
              {label}
              <ArrowUpRight size={16} />
            </span>
            <strong>{n}</strong>
          </Link>
        ))}
      </div>
      <div className="studio-feature-grid">
        <section className="studio-welcome">
          <div className="studio-welcome-copy">
            <span className="studio-kicker"><Sparkles size={15} /> YOUR RESIDENCE UNIVERSE</span>
            <p>Welcome back to your workspace</p>
            <h2>A new perspective.<br />Every residence.</h2>
            <p>ดูแลทุกโครงการ เชื่อมต่อทุกโอกาส ในพื้นที่เดียว</p>
            <Link href="/admin/projects">Explore your portfolio <ArrowUpRight size={17} /></Link>
          </div>
          <div className="studio-city" aria-hidden="true"><i /><i /><i /><div className="studio-orbit" /></div>
        </section>
        <section className="studio-gauge-card">
          <h2>Residence availability</h2><p className="muted">สัดส่วนห้องพร้อมขาย</p>
          <div className="studio-gauge" style={{ background: `conic-gradient(from 225deg, #29d9df 0deg, #7973ff ${rooms ? available / rooms * 270 : 0}deg, #303250 ${rooms ? available / rooms * 270 : 0}deg 270deg, transparent 270deg)` }}>
            <div><DoorOpen size={23} /><strong>{rooms ? `${Math.round(available / rooms * 100)}%` : "—"}</strong><span>{rooms ? "Available" : "No residences yet"}</span></div>
          </div>
          <div className="studio-gauge-footer"><span>Available <b>{available}</b></span><span>Total <b>{rooms}</b></span></div>
        </section>
        <section className="studio-queue">
          <span className="studio-kicker">WORKSPACE INBOX</span><h2>Needs your attention</h2><p className="muted">รายการที่รอการตรวจสอบ</p>
          <Link href="/admin/bookings"><span className="studio-queue-icon"><Clock3 size={20} /></span><span>Reservations<small>คำขอจองรอดำเนินการ</small></span><strong>{pending}</strong><ArrowUpRight size={15} /></Link>
          <Link href="/admin/submissions"><span className="studio-queue-icon"><Building2 size={20} /></span><span>Submissions<small>คอนโดรอการตรวจสอบ</small></span><strong>{submissions}</strong><ArrowUpRight size={15} /></Link>
          <Link href="/admin/history" className="studio-history-link">View workspace activity <ArrowUpRight size={15} /></Link>
        </section>
      </div>
      <PortfolioCharts months={activity} locations={locations.map(l => ({ label: `${l.province} · ${l.country}`, count: l._count }))} />
      <section className="availability-overview">
        <div>
          <p className="eyebrow">PORTFOLIO AVAILABILITY</p>
          <h2>Room for possibility.</h2>
          <p className="muted">
            {available} residences ready for their next chapter.
          </p>
        </div>
        <div className="availability-chart">
          <div
            className="availability-bar"
            aria-label={`${available} available, ${reserved} reserved, ${sold} sold`}
          >
            {statuses.map((s) => (
              <span
                key={s.status}
                className={s.status}
                style={{ flex: s._count }}
                title={`${pretty(s.status)}: ${s._count}`}
              />
            ))}
          </div>
          <div className="row wrap">
            {statuses.map((s) => (
              <span key={s.status}>
                <i className={s.status} />
                {pretty(s.status)} <strong>{s._count}</strong>
              </span>
            ))}
          </div>
        </div>
      </section>
      <section className="insight-card admin-inventory-chart" aria-labelledby="inventory-heading">
        <p className="eyebrow">LIVE INVENTORY</p>
        <h2 id="inventory-heading">Residence status distribution</h2>
        <p>Current inventory across all projects.</p>
        {statuses.map(s => <div className="status-meter" key={s.status}>
          <div><span>{pretty(s.status)}</span><strong>{s._count} / {rooms}</strong></div>
          <progress value={s._count} max={Math.max(1, rooms)} aria-label={`${pretty(s.status)}: ${s._count} of ${rooms}`} />
        </div>)}
        {!rooms && <p>Add residences to see your inventory distribution.</p>}
      </section>
      <div className="row between admin-section-title">
        <h2>Recent reservations</h2>
        <Link href="/admin/bookings" className="row muted">
          View all <ArrowUpRight size={15} />
        </Link>
      </div>
      <div className="admin-table table-wrap">
        <table>
          <thead>
            <tr>
              <th>Resident</th>
              <th>Residence</th>
              <th>Price</th>
              <th>Date</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((b) => (
              <tr key={b.id}>
                <td>{b.user.name}</td>
                <td>
                  {b.room.floor.building.project.name} · {b.room.roomNumber}
                </td>
                <td>{money(String(b.price))}</td>
                <td>{b.createdAt.toLocaleDateString("en-GB")}</td>
                <td>
                  <span className={`badge ${b.status}`}>
                    {pretty(b.status)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!bookings.length && (
          <div className="empty">
            <p>New reservation requests will appear here.</p>
          </div>
        )}
      </div>
    </>
  );
}
