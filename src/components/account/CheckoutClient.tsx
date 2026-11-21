"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, CreditCard, LockKeyhole, QrCode, ShieldCheck } from "lucide-react";

export default function CheckoutClient({
  paymentId,
  amount,
  description,
  status,
  receiptNumber,
  paidAt,
  provider,
  returnHref,
  returnLabel,
}: {
  paymentId: string;
  amount: number;
  description: string;
  status: string;
  receiptNumber: string | null;
  paidAt: string | null;
  provider: string;
  returnHref: string;
  returnLabel: string;
}) {
  const router = useRouter();
  const [method, setMethod] = useState<"CARD" | "PROMPTPAY">("PROMPTPAY");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [completed, setCompleted] = useState<{ receiptNumber: string; paidAt: string } | null>(
    status === "PAID" && receiptNumber ? { receiptNumber, paidAt: paidAt || new Date().toISOString() } : null,
  );

  async function confirmSandboxPayment() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/payments/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId, method }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ไม่สามารถยืนยันการชำระเงินได้");
      setCompleted({ receiptNumber: data.receiptNumber, paidAt: data.paidAt });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ไม่สามารถยืนยันการชำระเงินได้");
    } finally {
      setBusy(false);
    }
  }

  if (completed) {
    return (
      <section style={{ maxWidth: "560px", margin: "40px auto", padding: "32px", borderRadius: "20px", background: "rgba(20,16,38,0.92)", border: "1px solid rgba(74,222,128,0.35)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", color: "#4ade80", marginBottom: "16px" }}>
          <CheckCircle2 size={32} />
          <div>
            <p className="eyebrow" style={{ margin: 0, color: "#4ade80" }}>PAYMENT CONFIRMED</p>
            <h1 style={{ margin: "2px 0 0", fontSize: "1.6rem" }}>ชำระเงินเรียบร้อยแล้ว</h1>
          </div>
        </div>
        <p className="muted">ระบบได้รับยอดชำระและดำเนินการเปิดสิทธิ์ให้คุณโดยอัตโนมัติแล้ว</p>
        <div style={{ margin: "20px 0", padding: "16px", borderRadius: "12px", background: "rgba(255,255,255,0.04)", display: "grid", gap: "10px", fontSize: "0.95rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span className="muted">เลขที่ใบเสร็จ</span><strong>{completed.receiptNumber}</strong></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span className="muted">รายการ</span><strong>{description}</strong></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span className="muted">ยอดชำระ</span><strong>฿{amount.toLocaleString()}</strong></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span className="muted">วันที่ชำระ</span><span>{new Date(completed.paidAt).toLocaleString("th-TH")}</span></div>
        </div>
        <Link href={returnHref} className="btn" style={{ width: "100%", justifyContent: "center" }}>
          {returnLabel}
        </Link>
      </section>
    );
  }

  return (
    <section style={{ maxWidth: "600px", margin: "40px auto", padding: "32px", borderRadius: "20px", background: "rgba(20,16,38,0.92)", border: "1px solid rgba(167,139,250,0.28)" }}>
      <p className="eyebrow">CONDOVERSE SECURE CHECKOUT</p>
      <h1 style={{ marginTop: "6px", fontSize: "1.7rem" }}>ชำระเงิน</h1>
      <p className="muted">{description}</p>

      <div style={{ margin: "20px 0", padding: "16px", borderRadius: "12px", background: "rgba(139,92,246,0.12)", border: "1px solid rgba(167,139,250,0.3)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>ยอดชำระสุทธิ (THB)</span>
        <strong style={{ fontSize: "1.6rem" }}>฿{amount.toLocaleString()}</strong>
      </div>

      {provider === "SANDBOX" ? (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "20px" }}>
            <button
              type="button"
              onClick={() => setMethod("PROMPTPAY")}
              style={{
                padding: "14px",
                borderRadius: "12px",
                border: method === "PROMPTPAY" ? "2px solid #a78bfa" : "1px solid rgba(255,255,255,0.14)",
                background: method === "PROMPTPAY" ? "rgba(139,92,246,0.2)" : "rgba(255,255,255,0.03)",
                color: "#fff",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                fontWeight: 600,
              }}
            >
              <QrCode size={18} /> Thai QR PromptPay
            </button>
            <button
              type="button"
              onClick={() => setMethod("CARD")}
              style={{
                padding: "14px",
                borderRadius: "12px",
                border: method === "CARD" ? "2px solid #a78bfa" : "1px solid rgba(255,255,255,0.14)",
                background: method === "CARD" ? "rgba(139,92,246,0.2)" : "rgba(255,255,255,0.03)",
                color: "#fff",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                fontWeight: 600,
              }}
            >
              <CreditCard size={18} /> บัตรเครดิต / เดบิต
            </button>
          </div>

          {method === "PROMPTPAY" ? (
            <div style={{ textAlign: "center", padding: "20px", borderRadius: "14px", background: "rgba(255,255,255,0.04)", marginBottom: "20px" }}>
              <div style={{ width: "140px", height: "140px", margin: "0 auto 12px", borderRadius: "12px", background: "#fff", color: "#111", display: "grid", placeItems: "center" }}>
                <QrCode size={96} />
              </div>
              <p style={{ margin: 0, fontWeight: 600 }}>QR PromptPay (โหมดทดสอบ Sandbox)</p>
              <small className="muted">รหัสอ้างอิง: {paymentId.slice(-8).toUpperCase()}</small>
            </div>
          ) : (
            <div style={{ padding: "16px", borderRadius: "14px", background: "rgba(255,255,255,0.04)", marginBottom: "20px", display: "grid", gap: "10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem" }}>
                <span className="muted">บัตรทดสอบ (Sandbox Card)</span>
                <strong>•••• •••• •••• 4242</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem" }}>
                <span className="muted">วันหมดอายุ / CVC</span>
                <strong>12/29 · 424</strong>
              </div>
            </div>
          )}

          {error && <div className="error-box" role="alert" style={{ marginBottom: "14px" }}>{error}</div>}

          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={confirmSandboxPayment}
            style={{ width: "100%", justifyContent: "center" }}
          >
            <LockKeyhole size={16} />
            {busy ? "กำลังยืนยันการชำระเงิน…" : `ยืนยันการชำระเงิน ฿${amount.toLocaleString()}`}
          </button>

          <p className="muted" style={{ marginTop: "14px", fontSize: "0.82rem", display: "flex", alignItems: "center", gap: "6px" }}>
            <ShieldCheck size={15} /> โหมดทดสอบในตัว (Sandbox) — เมื่อใส่ STRIPE_SECRET_KEY ใน .env ระบบจะสลับใช้ Stripe Checkout จริงอัตโนมัติ
          </p>
        </>
      ) : (
        <div className="stack">
          <p className="muted">กำลังรอการยืนยันผลชำระเงินจาก Stripe Webhook กรุณารอสักครู่แล้วรีเฟรชหน้านี้</p>
          <button type="button" className="btn light" onClick={() => router.refresh()}>ตรวจสอบสถานะอีกครั้ง</button>
        </div>
      )}
    </section>
  );
}

