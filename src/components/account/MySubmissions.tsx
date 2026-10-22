import Link from "next/link";
import { ArrowUpRight, Building2, CheckCircle2, CircleDashed, ClipboardList, Clock3, Plus, XCircle } from "lucide-react";

type Submission = { id: string; projectName: string; status: string; reviewNote: string | null; createdAt: Date };
const statuses = {
  PENDING: { label: "รอตรวจสอบ", Icon: Clock3 },
  APPROVED: { label: "อนุมัติแล้ว", Icon: CheckCircle2 },
  REJECTED: { label: "ไม่ผ่านการอนุมัติ", Icon: XCircle },
};
export default function MySubmissions({ submissions }: { submissions: Submission[] }) {
  return <div className="member-submissions">
    <div className="member-owner-intro"><span className="member-owner-icon"><Building2 size={28} /></span><div><p className="eyebrow">PROPERTY OWNER SPACE</p><h2>พื้นที่สำหรับคอนโดของคุณ</h2><p>ส่งรายละเอียดให้ผู้ดูแลตรวจสอบ แล้วติดตามผลได้ที่นี่</p></div><Link className="btn" href="/list-your-condo"><Plus size={17} />ส่งเรื่องลงประกาศ</Link></div>
    <ol className="member-submission-steps"><li><ClipboardList size={18} /><span>01<strong>ส่งข้อมูลคอนโด</strong></span></li><li><Clock3 size={18} /><span>02<strong>Admin ตรวจสอบ</strong></span></li><li><CheckCircle2 size={18} /><span>03<strong>เตรียมเผยแพร่ประกาศ</strong></span></li></ol>
    <p className="member-submission-note">คำขอที่อนุมัติแล้วจะถูกเตรียมเป็นประกาศฉบับร่าง และเผยแพร่เมื่อผู้ดูแลตรวจรายละเอียดเรียบร้อย</p>
    <div className="member-submission-heading"><h2>คำขอของฉัน</h2><span>{submissions.length} รายการ</span></div>
    <div className="member-submission-list">
      {submissions.map(item => {
        const status = statuses[item.status as keyof typeof statuses] || { label: item.status, Icon: CircleDashed };
        return <article className="member-submission-card" key={item.id}>
          <div className="member-submission-card-top"><Building2 size={24} /><div><h3>{item.projectName}</h3><time dateTime={item.createdAt.toISOString()}>ส่งเมื่อ {item.createdAt.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" })}</time></div><span className={`member-submission-status status-${item.status.toLowerCase()}`}><status.Icon size={14} />{status.label}</span></div>
          {item.reviewNote && <div className="member-review-note"><strong>ข้อความจากผู้ดูแล</strong><p>{item.reviewNote}</p></div>}
          {item.status === "REJECTED" && <Link href="/list-your-condo" className="member-submission-retry">ส่งข้อมูลที่แก้ไขแล้วอีกครั้ง<ArrowUpRight size={15} /></Link>}
        </article>;
      })}
      {!submissions.length && <div className="member-submission-empty"><ClipboardList size={38} /><h3>เริ่มต้นประกาศแรกของคุณ</h3><p>มีคอนโดที่อยากลงประกาศ? เตรียมข้อมูลที่พักและช่องทางติดต่อ แล้วส่งให้ทีมงานตรวจสอบได้เลย</p><Link className="btn" href="/list-your-condo">ส่งข้อมูลคอนโด<ArrowUpRight size={16} /></Link></div>}
    </div>
  </div>;
}
