"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, PenTool, Printer } from "lucide-react";

export default function ContractActions({
  bookingId,
  defaultName,
  signed,
  canSign,
}: {
  bookingId: string;
  defaultName: string;
  signed: boolean;
  canSign: boolean;
}) {
  const router = useRouter();
  const [signerName, setSignerName] = useState(defaultName);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSign(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch(`/api/bookings/${bookingId}/contract`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signerName, accepted }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ไม่สามารถลงนามเอกสารได้");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ไม่สามารถลงนามเอกสารได้");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="contract-actions no-print">
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
        <button type="button" className="btn light" onClick={() => window.print()}>
          <Printer size={16} /> พิมพ์ / บันทึกเป็น PDF
        </button>
        {signed && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "#4ade80", fontWeight: 600 }}>
            <CheckCircle2 size={18} /> ลงนามอิเล็กทรอนิกส์เรียบร้อยแล้ว
          </span>
        )}
      </div>

      {!signed && canSign && (
        <form onSubmit={onSign} className="contract-sign-box">
          <h3><PenTool size={17} /> ลงนามอิเล็กทรอนิกส์ (E-Signature)</h3>
          <p className="muted">พิมพ์ชื่อ-นามสกุลจริงของคุณและยืนยันข้อตกลงเพื่อออกเลขที่สัญญาอย่างเป็นทางการ</p>
          <div style={{ display: "grid", gap: "12px", marginTop: "12px" }}>
            <label>
              ชื่อ-นามสกุลผู้ลงนาม
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="ระบุชื่อ-นามสกุลจริง"
              />
            </label>
            <label className="consent" style={{ display: "flex", alignItems: "flex-start", gap: "8px", cursor: "pointer" }}>
              <input type="checkbox" required checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
              <span>ข้าพเจ้ายอมรับเงื่อนไขและรายละเอียดของหนังสือยืนยันการจองฉบับนี้ และยินยอมให้บันทึกการลงนามอิเล็กทรอนิกส์</span>
            </label>
            {error && <div className="error-box" role="alert">{error}</div>}
            <button type="submit" className="btn" disabled={busy || !accepted || signerName.trim().length < 2}>
              <PenTool size={16} /> {busy ? "กำลังบันทึกการลงนาม…" : "ลงนามยืนยันเอกสาร"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

