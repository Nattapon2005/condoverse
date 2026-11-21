import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Header, Footer } from "@/components/Header";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { money, pretty } from "@/lib/format";
import { bookingDepositAmount } from "@/lib/payments";
import ContractActions from "@/components/account/ContractActions";
import CheckoutTriggerButton from "@/components/account/CheckoutTriggerButton";
import "./contract.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "ใบยืนยันการจองและสัญญา | CondoVerse" };

export default async function BookingContractPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  const { id } = await params;
  if (!user) redirect(`/login?callbackUrl=${encodeURIComponent(`/bookings/${id}/contract`)}`);

  const booking = await db.booking.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      room: {
        include: {
          roomType: true,
          floor: { include: { building: { include: { project: true } } } },
        },
      },
    },
  });
  if (!booking || (booking.userId !== user.id && user.role !== "ADMIN")) notFound();

  const payment = await db.payment.findFirst({
    where: { purpose: "BOOKING_DEPOSIT", referenceId: booking.id, status: "PAID" },
    orderBy: { paidAt: "desc" },
  });

  const project = booking.room.floor.building.project;
  const depositAmount = booking.depositAmount || bookingDepositAmount(booking.transactionType);
  const isRent = booking.transactionType === "RENT";
  const canPay = booking.paymentStatus !== "PAID" && (booking.status === "PENDING" || booking.status === "APPROVED") && booking.userId === user.id;
  const canSign = booking.status === "PENDING" || booking.status === "APPROVED";

  return (
    <>
      <Header />
      <main className="shell page-section">
        <div className="no-print" style={{ maxWidth: "820px", margin: "0 auto 12px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <Link href="/bookings" className="row muted">
            <ArrowLeft size={16} /> กลับไปหน้าการจองของฉัน
          </Link>
          {canPay && (
            <CheckoutTriggerButton
              purpose="BOOKING_DEPOSIT"
              referenceId={booking.id}
              label={`ชำระเงินมัดจำจอง ฿${depositAmount.toLocaleString()}`}
            />
          )}
        </div>

        <article className="contract-sheet">
          <header className="contract-header">
            <div>
              <p style={{ margin: 0, letterSpacing: "0.16em", fontSize: "0.75rem", fontWeight: 700, color: "#5b3fd6" }}>CONDOVERSE OFFICIAL DOCUMENT</p>
              <h1>{isRent ? "หนังสือยืนยันการจองและร่างสัญญาเช่า" : "หนังสือยืนยันการจองและร่างสัญญาจะซื้อจะขาย"}</h1>
            </div>
            <div className="contract-meta">
              <div><strong>เลขที่เอกสาร:</strong> {booking.contractNumber || `DRAFT-${booking.id.slice(-6).toUpperCase()}`}</div>
              <div><strong>วันที่สร้าง:</strong> {booking.createdAt.toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" })}</div>
              <div><strong>สถานะคำขอ:</strong> {pretty(booking.status)}</div>
              <div><strong>สถานะมัดจำ:</strong> {booking.paymentStatus === "PAID" ? `ชำระแล้ว (${payment?.receiptNumber || "PAID"})` : "รอชำระมัดจำ"}</div>
            </div>
          </header>

          <div className="contract-grid">
            <section className="contract-box">
              <h2>ข้อมูลผู้จอง ({isRent ? "ผู้เช่า" : "ผู้จะซื้อ"})</h2>
              <p><strong>ชื่อ-นามสกุล:</strong> {booking.user.name}</p>
              <p><strong>อีเมล:</strong> {booking.user.email}</p>
              <p><strong>เบอร์โทรศัพท์:</strong> {booking.phone}</p>
              {booking.notes && <p><strong>หมายเหตุ:</strong> {booking.notes}</p>}
            </section>

            <section className="contract-box">
              <h2>ข้อมูลห้องชุดและโครงการ</h2>
              <p><strong>โครงการ:</strong> {project.name}</p>
              <p><strong>ที่ตั้ง:</strong> {project.address}, {project.district}, {project.province}</p>
              <p><strong>อาคาร / ชั้น / ห้อง:</strong> {booking.room.floor.building.name} · {booking.room.floor.name} · ห้อง {booking.room.roomNumber}</p>
              <p><strong>รูปแบบห้อง:</strong> {booking.room.roomType.name} ({booking.room.roomType.sizeSqm} ตร.ม. · {booking.room.roomType.bedrooms} ห้องนอน · ทิศ{booking.room.direction})</p>
            </section>
          </div>

          <section className="contract-box" style={{ marginBottom: "20px" }}>
            <h2>สรุปราคาและเงื่อนไขการชำระเงิน</h2>
            <p><strong>ประเภทธุรกรรม:</strong> {isRent ? "เช่าพักอาศัย (RENT)" : "ซื้อกรรมสิทธิ์ (SALE)"}</p>
            <p><strong>ราคาตามคำขอจอง:</strong> {money(String(booking.price))}{isRent ? " / เดือน" : ""}</p>
            <p><strong>เงินมัดจำจองสิทธิ์:</strong> ฿{depositAmount.toLocaleString()} ({booking.paymentStatus === "PAID" ? "ชำระเรียบร้อยแล้ว" : "ยังไม่ชำระ"})</p>
            {booking.room.commonFee && <p><strong>ค่าส่วนกลาง:</strong> ฿{Number(booking.room.commonFee).toLocaleString()} / ตร.ม. / เดือน</p>}
            {isRent && booking.room.minimumLeaseMonths && <p><strong>สัญญาเช่าขั้นต่ำ:</strong> {booking.room.minimumLeaseMonths} เดือน</p>}
          </section>

          <section className="contract-terms">
            <strong>ข้อตกลงและเงื่อนไขเบื้องต้น</strong>
            <ol>
              <li>เอกสารฉบับนี้เป็นหนังสือยืนยันการจองสิทธิ์ห้องชุดหมายเลข {booking.room.roomNumber} ผ่านแพลตฟอร์ม CondoVerse</li>
              <li>ราคาที่ระบุในเอกสารนี้ยึดตามราคาห้อง ณ วันที่ส่งคำขอจอง และจะไม่เปลี่ยนแปลงหากมีการปรับราคาประกาศในภายหลัง</li>
              <li>เมื่อผู้จองลงนามอิเล็กทรอนิกส์และ/หรือชำระเงินมัดจำแล้ว ระบบจะล็อกสิทธิ์ห้องชุดไว้เพื่อเข้าสู่ขั้นตอนทำสัญญาฉบับสมบูรณ์กับโครงการหรือผู้ดูแล</li>
              <li>กรณีคำขอจองไม่ได้รับการอนุมัติหรือถูกยกเลิกตามเงื่อนไข ห้องชุดจะกลับสู่สถานะพร้อมจองโดยอัตโนมัติ</li>
            </ol>
          </section>

          <div className="contract-signatures">
            <div>
              <p style={{ margin: 0, fontWeight: 600 }}>ลงชื่อผู้จอง ({isRent ? "ผู้เช่า" : "ผู้จะซื้อ"})</p>
              {booking.contractSignedAt ? (
                <div style={{ marginTop: "14px" }}>
                  <div className="contract-sig-script">{booking.contractSignerName}</div>
                  <small style={{ color: "#4b4563" }}>
                    ลงนามอิเล็กทรอนิกส์เมื่อ {booking.contractSignedAt.toLocaleString("th-TH")}
                  </small>
                </div>
              ) : (
                <div className="contract-sig-line">({booking.user.name}) — รอการลงนาม</div>
              )}
            </div>
            <div>
              <p style={{ margin: 0, fontWeight: 600 }}>ลงชื่อผู้รับจอง (CondoVerse / ตัวแทนโครงการ)</p>
              <div style={{ marginTop: "14px" }}>
                <div className="contract-sig-script">CondoVerse Authorized</div>
                <small style={{ color: "#4b4563" }}>
                  สถานะตรวจสอบ: {pretty(booking.status)}
                </small>
              </div>
            </div>
          </div>
        </article>

        <ContractActions
          bookingId={booking.id}
          defaultName={booking.user.name}
          signed={Boolean(booking.contractSignedAt)}
          canSign={canSign && booking.userId === user.id}
        />
      </main>
      <Footer />
    </>
  );
}

