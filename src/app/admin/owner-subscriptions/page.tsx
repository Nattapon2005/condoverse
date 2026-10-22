import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { db } from "@/lib/db";
import OwnerPlanAction from "@/components/account/OwnerPlanAction";
import "@/app/owner-plans/owner-plans.css";
export const dynamic = "force-dynamic";
export default async function OwnerSubscriptions() {
  await requireAdminPage();
  const requests = await db.ownerSubscription.findMany({ where: { status: { in: ["PENDING", "ACTIVE"] } }, include: { user: { select: { name: true, email: true } } }, orderBy: [{ status: "desc" }, { createdAt: "asc" }], take: 100 });
  return <><p className="eyebrow">PROPERTY PARTNERS</p><h1>แพ็กเกจเจ้าของคอนโด</h1><p>ยืนยันการเปิดสิทธิ์ด้วยตนเอง ราคาตัวอย่าง ไม่มีการเรียกเก็บเงินผ่านระบบนี้ บันทึกเหตุผลทุกครั้งเพื่อการตรวจสอบย้อนหลัง</p><Link href="/admin/history">ดูประวัติการดำเนินการ →</Link>{requests.length === 0 && <p>ไม่มีคำขอหรือแพ็กเกจที่เปิดสิทธิ์</p>}{requests.map(item => <article className="owner-admin-request" key={item.id}><header><strong>{item.user.name} • {item.user.email}</strong><span>{item.status === "PENDING" ? "รอตรวจสอบ" : item.endsAt && item.endsAt <= new Date() ? "หมดอายุ" : "เปิดสิทธิ์แล้ว"}</span></header><p>Pro {item.cycle === "YEARLY" ? "รายปี" : "รายเดือน"} • ฿{item.amount.toLocaleString()} • {item.createdAt.toLocaleString("th-TH")}</p>{item.endsAt && <p>สิ้นสุด {item.endsAt.toLocaleString("th-TH")}</p>}{item.reviewNote && <p>{item.reviewNote}</p>}<div className="owner-admin-actions">{item.status === "PENDING" ? <><OwnerPlanAction id={item.id} decision="APPROVE" /><OwnerPlanAction id={item.id} decision="REJECT" /></> : <OwnerPlanAction id={item.id} decision="REVOKE" />}</div></article>)}</>;
}
