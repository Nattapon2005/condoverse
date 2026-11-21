import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, BarChart3, Bookmark, Eye, Heart, Rocket, Sparkles } from "lucide-react";
import { Header, Footer } from "@/components/Header";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { BOOST_PRICES } from "@/lib/payments";
import CheckoutTriggerButton from "@/components/account/CheckoutTriggerButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "สถิติผู้เข้าชมและดันประกาศ | CondoVerse" };

export default async function OwnerAnalyticsPage() {
  const user = await currentUser();
  if (!user) redirect("/login?callbackUrl=/owner-analytics");

  const submissions = await db.condoSubmission.findMany({
    where: { ownerId: user.id, projectId: { not: null } },
    orderBy: { createdAt: "desc" },
    include: { project: true },
  });

  const projectIds = submissions.map((s) => s.projectId).filter((id): id is string => Boolean(id));
  const projects = user.role === "ADMIN" && projectIds.length === 0
    ? await db.project.findMany({ orderBy: { createdAt: "desc" }, take: 20 })
    : submissions.map((s) => s.project).filter((p): p is NonNullable<typeof p> => Boolean(p));

  const ids = projects.map((p) => p.id);
  const [recentCounts, favoriteCounts, bookings] = ids.length
    ? await Promise.all([
      db.recentView.groupBy({ by: ["projectId"], where: { projectId: { in: ids } }, _count: true }),
      db.favorite.groupBy({ by: ["projectId"], where: { projectId: { in: ids } }, _count: true }),
      db.booking.findMany({
        where: { room: { floor: { building: { projectId: { in: ids } } } } },
        select: { status: true, room: { select: { floor: { select: { building: { select: { projectId: true } } } } } } },
      }),
    ])
    : [[], [], []];

  const now = new Date();
  const rows = projects.map((project) => {
    const uniqueViews = recentCounts.find((r) => r.projectId === project.id)?._count || 0;
    const totalViews = Math.max(project.viewCount, uniqueViews);
    const favs = favoriteCounts.find((f) => f.projectId === project.id)?._count || 0;
    const projectBookings = bookings.filter((b) => b.room.floor.building.projectId === project.id);
    const approvedBookings = projectBookings.filter((b) => b.status === "APPROVED").length;
    const conversion = totalViews > 0 ? ((projectBookings.length / totalViews) * 100).toFixed(1) : "0.0";
    const isBoosted = Boolean(project.boostedUntil && project.boostedUntil > now);
    return { project, totalViews, uniqueViews, favs, bookingCount: projectBookings.length, approvedBookings, conversion, isBoosted };
  });

  const summary = {
    views: rows.reduce((s, r) => s + r.totalViews, 0),
    favs: rows.reduce((s, r) => s + r.favs, 0),
    bookings: rows.reduce((s, r) => s + r.bookingCount, 0),
    boosted: rows.filter((r) => r.isBoosted).length,
  };

  return (
    <>
      <Header />
      <main className="shell page-section">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "16px", marginBottom: "28px" }}>
          <div>
            <p className="eyebrow">OWNER ANALYTICS &amp; BOOST</p>
            <h1 style={{ margin: "6px 0 8px" }}>สถิติผู้เข้าชมและดันประกาศ</h1>
            <p className="muted" style={{ margin: 0 }}>ติดตามยอดเข้าชม รายการโปรด คำขอจอง และดันประกาศขึ้นตำแหน่งแนะนำในหน้าสำรวจ</p>
          </div>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Link href="/owner-plans" className="btn light">แพ็กเกจของฉัน</Link>
            <Link href="/list-your-condo" className="btn">ลงประกาศเพิ่ม <ArrowUpRight size={16} /></Link>
          </div>
        </div>

        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "32px" }}>
          {[
            { label: "ยอดเข้าชมรวม", value: summary.views.toLocaleString(), icon: Eye },
            { label: "บันทึกเป็นรายการโปรด", value: summary.favs.toLocaleString(), icon: Heart },
            { label: "คำขอจองทั้งหมด", value: summary.bookings.toLocaleString(), icon: Bookmark },
            { label: "ประกาศที่กำลังดันอยู่", value: summary.boosted.toLocaleString(), icon: Rocket },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} style={{ padding: "20px", borderRadius: "16px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(167,139,250,0.2)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#a78bfa", marginBottom: "8px" }}>
                <Icon size={18} />
                <span style={{ fontSize: "0.86rem" }}>{label}</span>
              </div>
              <strong style={{ fontSize: "1.9rem" }}>{value}</strong>
            </div>
          ))}
        </section>

        {rows.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center", borderRadius: "20px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <BarChart3 size={40} style={{ opacity: 0.7, marginBottom: "12px" }} />
            <h2>ยังไม่มีโครงการที่เผยแพร่ในบัญชีของคุณ</h2>
            <p className="muted">เมื่อคำขอลงประกาศของคุณได้รับการอนุมัติจากผู้ดูแล สถิติผู้เข้าชมและเครื่องมือดันประกาศจะแสดงที่นี่</p>
            <Link href="/list-your-condo" className="btn" style={{ marginTop: "12px" }}>ส่งประกาศคอนโดแรกของคุณ</Link>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "18px" }}>
            {rows.map(({ project, totalViews, uniqueViews, favs, bookingCount, approvedBookings, conversion, isBoosted }) => (
              <article key={project.id} style={{ padding: "24px", borderRadius: "18px", background: "rgba(20,16,38,0.88)", border: isBoosted ? "1px solid rgba(167,139,250,0.6)" : "1px solid rgba(255,255,255,0.1)", display: "grid", gap: "16px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <h2 style={{ margin: 0, fontSize: "1.3rem" }}>{project.name}</h2>
                      {isBoosted && (
                        <span style={{ padding: "3px 10px", borderRadius: "999px", background: "rgba(139,92,246,0.28)", color: "#d8b4fe", fontSize: "0.78rem", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "4px" }}>
                          <Sparkles size={13} /> กำลังดันประกาศถึง {project.boostedUntil!.toLocaleDateString("th-TH")}
                        </span>
                      )}
                      {!project.published && (
                        <span style={{ padding: "3px 10px", borderRadius: "999px", background: "rgba(255,255,255,0.08)", fontSize: "0.78rem" }}>ฉบับร่าง</span>
                      )}
                    </div>
                    <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.9rem" }}>{project.district}, {project.province}</p>
                  </div>
                  {project.published && (
                    <Link href={`/projects/${project.slug}`} className="btn light">
                      เปิดหน้าโครงการ <ArrowUpRight size={15} />
                    </Link>
                  )}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "12px", padding: "14px", borderRadius: "12px", background: "rgba(255,255,255,0.03)" }}>
                  <div><small className="muted">ยอดเข้าชม</small><div style={{ fontSize: "1.2rem", fontWeight: 700 }}>{totalViews.toLocaleString()}</div><small className="muted">ผู้ชมที่ล็อกอิน {uniqueViews}</small></div>
                  <div><small className="muted">รายการโปรด</small><div style={{ fontSize: "1.2rem", fontWeight: 700 }}>{favs.toLocaleString()}</div></div>
                  <div><small className="muted">คำขอจอง</small><div style={{ fontSize: "1.2rem", fontWeight: 700 }}>{bookingCount}</div><small className="muted">อนุมัติแล้ว {approvedBookings}</small></div>
                  <div><small className="muted">อัตราการจอง</small><div style={{ fontSize: "1.2rem", fontWeight: 700 }}>{conversion}%</div></div>
                </div>

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                  <CheckoutTriggerButton
                    purpose="LISTING_BOOST"
                    referenceId={project.id}
                    boostDuration="DAYS_7"
                    label={`${BOOST_PRICES.DAYS_7.label} (฿${BOOST_PRICES.DAYS_7.amount.toLocaleString()})`}
                  />
                  <CheckoutTriggerButton
                    purpose="LISTING_BOOST"
                    referenceId={project.id}
                    boostDuration="DAYS_30"
                    label={`${BOOST_PRICES.DAYS_30.label} (฿${BOOST_PRICES.DAYS_30.amount.toLocaleString()})`}
                    className="btn light"
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
