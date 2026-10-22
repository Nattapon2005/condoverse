"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
export default function OwnerPlanAction({ cycle, id, decision, disabled = false }: {
  cycle?: "MONTHLY" | "YEARLY"; id?: string; decision?: "APPROVE" | "REJECT" | "REVOKE"; disabled?: boolean;
}) {
  const router = useRouter();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  async function submit() {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try {
      const response = await fetch(decision ? "/api/admin/owner-subscriptions" : "/api/owner-subscriptions", {
        method: cycle ? "POST" : "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(decision ? { id, decision, note } : cycle ? { cycle } : { id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ไม่สามารถทำรายการได้");
      router.refresh();
    } catch (error) { setError(error instanceof Error ? error.message : "ไม่สามารถทำรายการได้"); }
    finally { pending.current = false; setBusy(false); }
  }
  const label = cycle ? "ขอเปิดใช้ Pro" : decision === "APPROVE" ? "ยืนยันเปิดสิทธิ์" : decision === "REJECT" ? "ไม่อนุมัติ" : decision === "REVOKE" ? "ระงับสิทธิ์" : "ยกเลิกคำขอ";
  return <div className="owner-plan-action">
    {decision && <label>เหตุผล / หลักฐานอ้างอิง<input aria-label={`เหตุผล ${label}`} value={note} onChange={event => setNote(event.target.value)} maxLength={1000} placeholder="ระบุเหตุผลอย่างน้อย 3 ตัวอักษร" /></label>}
    <button type="button" className="btn" disabled={disabled || busy || (!!decision && note.trim().length < 3)} aria-busy={busy} onClick={submit}>{busy ? "กำลังบันทึก…" : label}</button>
    {error && <p role="alert">{error}</p>}
  </div>;
}
