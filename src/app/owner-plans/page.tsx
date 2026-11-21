import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Building2, Check, ChevronDown, Clock3, FileText, Layers3, ShieldCheck, Sparkles } from "lucide-react";
import { Header, Footer } from "@/components/Header";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ownerEntitlement } from "@/lib/owner-subscriptions";
import { OWNER_PRICES } from "@/lib/owner-plans";
import OwnerPlanAction from "@/components/account/OwnerPlanAction";
import CheckoutTriggerButton from "@/components/account/CheckoutTriggerButton";
import styles from "./owner-plans.module.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "แพ็กเกจเจ้าของคอนโด" };
export default async function OwnerPlans() {
  const user = await currentUser();
  const entitlement = user ? await ownerEntitlement(user.id) : null;
  const history = user ? await db.ownerSubscription.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 30 }) : [];
  const pending = history.some(item => item.status === "PENDING");
  const savings = OWNER_PRICES.MONTHLY * 12 - OWNER_PRICES.YEARLY;
  const labels: Record<string, string> = { PENDING: "รอตรวจสอบ", ACTIVE: "เปิดสิทธิ์แล้ว", REJECTED: "ไม่อนุมัติ", REVOKED: "ระงับสิทธิ์", CANCELLED: "ยกเลิกคำขอ", SUPERSEDED: "ต่ออายุแล้ว" };
  return <><Header /><main className={`shell owner-plans ${styles.page}`}>
    <Link href="/list-your-condo" className="owner-back"><ArrowLeft size={15} /> กลับไปพื้นที่ลงประกาศ</Link>
    <header className="owner-plans-hero">
      <span className="owner-eyebrow"><span /> CONDOVERSE FOR OWNERS</span>
      <h1>พื้นที่สำหรับประกาศของคุณ</h1>
      <p>เริ่มต้นจากห้องแรก เติบโตไปกับทุกโอกาสใหม่<br className="owner-desktop-break" />เลือกพื้นที่ที่พอดีกับคุณ แล้วให้เราช่วยดูแลขั้นตอนต่อไป</p>
      <div className="owner-hero-benefits"><span><ShieldCheck size={16} /> ตรวจสอบทุกประกาศ</span><span><Layers3 size={16} /> จัดการในบัญชีเดียว</span><span><Clock3 size={16} /> ไม่มีการต่ออายุอัตโนมัติ</span></div>
    </header>
    {entitlement && <section className="owner-plan-current" aria-label="แพ็กเกจปัจจุบัน">
      <div className="owner-current-identity"><span className="owner-current-icon"><Building2 size={23} /></span><div><small>แพ็กเกจของคุณ</small><h2>{entitlement.plan === "PRO" ? "Pro" : "Free"}<span>ปัจจุบัน</span></h2></div></div>
      <div className="owner-quota"><div><span>พื้นที่ลงประกาศ</span><strong>{entitlement.used} / {entitlement.limit}<small> รายการ</small></strong></div><meter min={0} max={entitlement.limit} value={Math.min(entitlement.used, entitlement.limit)} aria-label={`ใช้สิทธิ์ ${entitlement.used} จาก ${entitlement.limit} รายการ`} /><p>{entitlement.used > entitlement.limit ? "จำนวนรายการเกินสิทธิ์ปัจจุบัน เลือก Pro เพื่อส่งประกาศเพิ่ม" : "นับรวมคำขอรอตรวจสอบและประกาศที่อนุมัติ"}</p></div>
      <div className="owner-current-link"><span>{entitlement.endsAt ? `ใช้ได้ถึง ${entitlement.endsAt.toLocaleDateString("th-TH")}` : "ใช้งานได้โดยไม่มีวันหมดอายุ"}</span><Link href="/list-your-condo">จัดการประกาศ <ArrowUpRight size={16} /></Link></div>
    </section>}
    <div className="owner-plans-section-heading"><div><span className="owner-eyebrow">FIND YOUR FIT</span><h2>เลือกแพ็กเกจที่ใช่</h2></div><span>สิทธิ์ชัดเจน เริ่มต้นได้ตามจังหวะของคุณ</span></div>
    {pending && <p className="owner-pending-notice" role="status"><Clock3 size={18} /> คำขอของคุณกำลังรอตรวจสอบ <a href="#owner-plan-history">ดูคำขอหรือยกเลิกด้านล่าง</a></p>}
    <section className="owner-plan-grid" aria-label="แพ็กเกจ">
      <article className="owner-plan-card">
        <div className="owner-card-top"><span className="owner-plan-icon"><Building2 size={23} /></span><span className="owner-card-category">สำหรับห้องแรก</span></div>
        <h3>Free</h3><p className="owner-card-description">เริ่มลงประกาศและรู้จักโอกาสใหม่</p>
        <div className="owner-price-block"><p className="owner-plan-price">ฟรี</p><span>เริ่มต้นได้ ไม่จำกัดระยะเวลา</span></div>
        <div className="owner-listing-allowance"><Layers3 size={17} /><strong>1</strong><span>ประกาศ</span></div>
        <ul><li><Check />ส่งรายละเอียดและพิกัดโครงการ</li><li><Check />ทีมงานตรวจสอบก่อนเผยแพร่</li><li><Check />ติดตามสถานะคำขอในบัญชี</li></ul>
        <Link className="btn light owner-plan-cta" href="/list-your-condo">เริ่มลงประกาศ <ArrowUpRight size={17} /></Link><p className="owner-card-footnote">เหมาะกับเจ้าของคอนโด 1 ห้อง</p>
      </article>
      {(["MONTHLY", "YEARLY"] as const).map(cycle => <article className={`owner-plan-card ${cycle === "YEARLY" ? "owner-plan-featured" : ""}`} key={cycle}>
        <div className="owner-card-top"><span className="owner-plan-icon">{cycle === "YEARLY" ? <Sparkles size={23} /> : <Layers3 size={23} />}</span><span className="owner-card-category">{cycle === "YEARLY" ? "คุ้มค่าสำหรับระยะยาว" : "ยืดหยุ่นทุกเดือน"}</span></div>
        <h3>Pro <span>{cycle === "MONTHLY" ? "รายเดือน" : "รายปี"}</span></h3><p className="owner-card-description">{cycle === "MONTHLY" ? "พื้นที่เพิ่ม สำหรับโอกาสที่มากขึ้น" : "ดูแลหลายประกาศได้ตลอดทั้งปี"}</p>
        <div className="owner-price-block"><p className="owner-plan-price"><span className="owner-currency">฿</span>{OWNER_PRICES[cycle].toLocaleString()}<small> / {cycle === "MONTHLY" ? "เดือน" : "ปี"}</small></p><span>{cycle === "YEARLY" ? `ประหยัด ${savings.toLocaleString()} บาท เทียบกับรายเดือน 12 เดือน` : "เลือกขอเปิดสิทธิ์เป็นรอบรายเดือน"}</span></div>
        <div className="owner-listing-allowance"><Layers3 size={17} /><strong>10</strong><span>ประกาศ</span>{cycle === "YEARLY" && <small>สิทธิ์ 12 เดือน</small>}</div>
        <ul><li><Check />จัดการได้สูงสุด 10 ประกาศ</li><li><Check />สิทธิ์เริ่มเมื่อแอดมินยืนยัน</li><li><Check />ต่ออายุสะสมจากวันหมดอายุเดิม</li></ul>
        {user ? <div style={{ display: "grid", gap: "8px" }}><CheckoutTriggerButton purpose="OWNER_PLAN" cycle={cycle} label={`ชำระเงินเปิดสิทธิ์ทันที (฿${OWNER_PRICES[cycle].toLocaleString()})`} className="btn owner-plan-cta" /><OwnerPlanAction cycle={cycle} disabled={pending} /></div> : <Link className="btn owner-plan-cta" href="/login?callbackUrl=/owner-plans">เข้าสู่ระบบเพื่อเลือก <ArrowUpRight size={17} /></Link>}
        <p className="owner-card-footnote">{pending ? "รอผลคำขอปัจจุบันก่อนเลือกใหม่" : "ส่งคำขอให้ทีมงานตรวจสอบก่อนเปิดสิทธิ์"}</p>
      </article>)}
    </section>
    <aside className="owner-plan-notice"><ShieldCheck size={21} /><div><strong>เลือกแพ็กเกจได้อย่างสบายใจ</strong><p>ราคาตัวอย่างสำหรับโครงงาน ไม่มีการตัดเงินหรือการรับชำระเงินผ่านเว็บไซต์ แอดมินจะตรวจสอบคำขอก่อนเปิดสิทธิ์</p></div><span>DEMO PRICING</span></aside>
    <section className="owner-details" aria-label="รายละเอียดแพ็กเกจ">
      <details><summary>สิทธิ์ลงประกาศนับอย่างไร? <ChevronDown size={18} /></summary><p>นับรวมคำขอที่รอตรวจสอบและคำขอที่อนุมัติแล้ว รวมถึงโครงการฉบับร่าง คำขอที่ถูกปฏิเสธไม่นับโควตา ทุกประกาศต้องผ่านการตรวจสอบก่อนเผยแพร่</p></details>
      <details><summary>เมื่อแพ็กเกจ Pro หมดอายุจะเกิดอะไรขึ้น? <ChevronDown size={18} /></summary><p>สิทธิ์จะกลับเป็น Free โดยไม่ลบประกาศเดิม หากใช้จำนวนรายการครบหรือเกินสิทธิ์ จะส่งประกาศใหม่ไม่ได้จนกว่าจะมีสิทธิ์เพียงพอ ไม่มีการต่ออายุหรือตัดเงินอัตโนมัติ</p></details>
      <details><summary>แพ็กเกจรวมการสร้างโมเดล 3D หรือไม่? <ChevronDown size={18} /></summary><p>บริการสร้างโมเดล 3D ต้องประเมินแยกตามงาน แพ็กเกจนี้ไม่รวมการสร้างโมเดล สถิติผู้เข้าชม หรือการดันประกาศ</p></details>
    </section>
    {user && <section className="owner-plan-history" id="owner-plan-history"><div className="owner-plans-section-heading"><div><span className="owner-eyebrow">YOUR ACTIVITY</span><h2>ประวัติแพ็กเกจ</h2></div><span>{history.length} รายการล่าสุด</span></div>
      {history.length === 0 && <div className="owner-history-empty"><span><FileText size={25} /></span><div><strong>เริ่มต้นเมื่อคุณพร้อม</strong><p>เมื่อส่งคำขอแพ็กเกจ คุณจะติดตามสถานะได้ที่นี่</p></div></div>}
      {history.map(item => { const expired = item.status === "ACTIVE" && item.endsAt && item.endsAt <= new Date(); return <article key={item.id}><div className="owner-history-info"><span className="owner-history-icon"><FileText size={20} /></span><div><strong>Pro {item.cycle === "YEARLY" ? "รายปี" : "รายเดือน"}</strong><p>฿{item.amount.toLocaleString()} · {item.createdAt.toLocaleDateString("th-TH")}</p>{item.endsAt && <p>วันสิ้นสุด: {item.endsAt.toLocaleString("th-TH")}</p>}{item.reviewNote && <p className="owner-review-note">{item.reviewNote}</p>}</div></div><span className="owner-status" data-status={expired ? "EXPIRED" : item.status}><i />{expired ? "หมดอายุ" : labels[item.status] || item.status}</span>{item.status === "PENDING" && <OwnerPlanAction id={item.id} />}</article>; })}
    </section>}
  </main><Footer /></>;
}
