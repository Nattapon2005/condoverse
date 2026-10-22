import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdminPage } from "@/lib/auth";
import { projectQuality } from "@/lib/property-details";
import { propertyIdentity } from "@/lib/property-identity";
export default async function DataQuality() {
  await requireAdminPage();
  const projects = await db.project.findMany({ orderBy:{updatedAt:"desc"} });
  const keys = projects.map(p=>propertyIdentity(p).duplicateKey);
  return <><div className="admin-page-heading"><div><p className="eyebrow">DATA HEALTH</p><h1>คุณภาพข้อมูล</h1><p className="muted">คะแนนความครบถ้วนไม่ได้ยืนยันความถูกต้อง ตรวจข้อมูลก่อนเผยแพร่ทุกครั้ง</p></div></div><div className="submission-list">
    {projects.map((project,index)=>{ const quality=projectQuality(project); const duplicates=projects.filter((p,i)=>i!==index&&keys[i]===keys[index]); return <article className="submission-card" key={project.id}><div className="row between wrap"><h2>{project.name}</h2><strong>{quality.score}%</strong></div><progress max={100} value={quality.score} aria-label={`ความครบถ้วน ${project.name}`} /><p>{quality.missing.length?`ยังขาด: ${quality.missing.join(" · ")}`:"ข้อมูลพื้นฐานครบแล้ว"}</p><p>ตรวจสอบล่าสุด: {project.lastVerifiedAt?project.lastVerifiedAt.toLocaleString("th-TH",{timeZone:"Asia/Bangkok"}):"ยังไม่ยืนยัน / มีการแก้ไขหลังตรวจสอบ"}</p>{duplicates.length>0&&<p className="error-box">อาจซ้ำกับ: {duplicates.map(p=>p.name).join(", ")} — ตรวจสอบรายการเดิมก่อนสร้างใหม่</p>}<Link className="btn light" href={`/admin/projects?edit=${project.id}`}>เติมข้อมูล / ตรวจสอบ</Link></article>; })}
    {!projects.length&&<p className="empty">ยังไม่มีโครงการ</p>}</div></>;
}
