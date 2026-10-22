import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdminPage } from "@/lib/auth";
export default async function History({ searchParams }: { searchParams: Promise<{ entity?: string; recordId?: string; page?: string }> }) {
  await requireAdminPage();
  const query = await searchParams;
  const page = Math.max(1,Math.min(100000,Math.trunc(Number(query.page)||1)));
  const where = { ...(query.entity ? { entity:query.entity } : {}), ...(query.recordId ? { recordId:query.recordId } : {}) };
  const [entries,count] = await Promise.all([db.auditLog.findMany({ where, orderBy:[{createdAt:"desc"},{id:"desc"}], take:30, skip:(page-1)*30 }),db.auditLog.count({where})]);
  const href = (p:number) => `/admin/history?${new URLSearchParams({entity:query.entity||"",recordId:query.recordId||"",page:String(p)})}`;
  return <><div className="admin-page-heading"><div><p className="eyebrow">AUDIT TRAIL</p><h1>ประวัติการแก้ไข</h1><p className="muted">ใครเปลี่ยนอะไร เมื่อไร · เก็บประวัติตั้งแต่เปิดใช้ระบบนี้</p></div></div>
    <form className="table-toolbar"><label>หมวดข้อมูล<input name="entity" defaultValue={query.entity} placeholder="projects / rooms / submissions" /></label><label>รหัสรายการ<input name="recordId" defaultValue={query.recordId} /></label><button className="btn">ค้นหาประวัติ</button></form>
    <div className="submission-list">{entries.map(entry => <article key={entry.id} className="submission-card"><div className="row between wrap"><strong>{entry.action} · {entry.entity}</strong><span>{entry.createdAt.toLocaleString("th-TH",{timeZone:"Asia/Bangkok"})}</span></div><p>{entry.actorName} · {entry.recordId}</p>{entry.reason && <p>เหตุผล: {entry.reason}</p>}<details><summary>ดูข้อมูลก่อนและหลัง</summary><div className="audit-diff"><pre>{JSON.stringify(entry.before,null,2)}</pre><pre>{JSON.stringify(entry.after,null,2)}</pre></div></details></article>)}</div>
    {!entries.length && <p className="empty">ไม่พบประวัติ</p>}<div className="table-pagination"><span>{count} รายการ · หน้า {page}</span><div className="row">{page>1&&<Link href={href(page-1)}>ก่อนหน้า</Link>}{page*30<count&&<Link href={href(page+1)}>ถัดไป</Link>}</div></div></>;
}
