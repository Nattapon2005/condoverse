import Link from "next/link";
import { Header, Footer } from "@/components/Header";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import CondoSubmissionForm from "@/components/account/CondoSubmissionForm";
import { ArrowUpRight, CheckCircle2, ClipboardList, ShieldCheck, UserRound } from "lucide-react";
import "./submission.css";

export const dynamic = "force-dynamic";
export default async function ListYourCondo() {
  const user = await currentUser();
  const submissions = user ? await db.condoSubmission.findMany({
    where: { ownerId: user.id }, orderBy: { createdAt: "desc" }, take: 30,
    select: { id: true, projectName: true, status: true, reviewNote: true, createdAt: true },
  }) : [];
  return <><Header /><main className="shell condo-submission-page">
    <p className="eyebrow">PROPERTY PARTNERS</p>
    <div className="owner-entry-banner"><span><ShieldCheck size={22} />สำหรับเจ้าของคอนโดและสมาชิก</span><p>เข้าสู่ระบบเพื่อส่งเรื่องลงประกาศ ทีมงานจะตรวจสอบข้อมูลก่อนเผยแพร่บนเว็บไซต์</p><div><span><UserRound size={16} />สมัครสมาชิก</span><span><ClipboardList size={16} />ส่งข้อมูลคอนโด</span><span><CheckCircle2 size={16} />รอ Admin ตรวจสอบ</span></div></div>
    <h1>ลงคอนโดบน CondoVerse</h1>
    <p className="muted">กรอกข้อมูลโครงการและที่อยู่จริง ค้นหาพิกัดบนแผนที่ แล้วส่งให้ทีมงานตรวจสอบ</p>
    {!user ? <div className="condo-login"><p>เข้าสู่ระบบหรือสมัครสมาชิกก่อนส่งข้อมูลคอนโด</p>
      <Link className="btn" href="/login?callbackUrl=/list-your-condo">เข้าสู่ระบบ</Link>
      <Link className="btn light" href="/register?callbackUrl=/list-your-condo">สมัครสมาชิก</Link></div> : <>
      <Link href="/dashboard/submissions" className="owner-track-link">ติดตามคำขอลงประกาศของฉัน<ArrowUpRight size={17} /></Link>
      <Link href="/owner-analytics" className="owner-track-link">สถิติผู้เข้าชมและดันประกาศ<ArrowUpRight size={17} /></Link>
      <div className="owner-entry-banner"><Link href="/owner-plans">ดูแพ็กเกจเจ้าของคอนโด / จัดการสิทธิ์ลงประกาศ →</Link><p>Free ลงได้ 1 รายการ • Pro ลงได้ 10 รายการ • ทุกประกาศผ่านการตรวจสอบ</p></div>
      <CondoSubmissionForm />
      <section className="condo-history"><h2>คำขอของคุณ</h2>
        {submissions.map((item) => <article key={item.id}><strong>{item.projectName}</strong><span>{item.status === "PENDING" ? "รอตรวจสอบ" : item.status === "APPROVED" ? "อนุมัติเป็นฉบับร่าง" : "ไม่อนุมัติ"}</span><small>{item.createdAt.toLocaleDateString("th-TH")}</small>{item.reviewNote && <p>{item.reviewNote}</p>}</article>)}
        {!submissions.length && <p className="muted">ยังไม่มีคำขอ</p>}
      </section>
    </>}
  </main><Footer /></>;
}
