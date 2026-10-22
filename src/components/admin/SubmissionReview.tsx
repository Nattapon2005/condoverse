"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SubmissionReview({ id, hasCoordinates }: { id: string; hasCoordinates: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  async function review(decision: "APPROVED" | "REJECTED") {
    if (decision === "REJECTED" && !reviewNote.trim()) { setError("กรุณาระบุเหตุผลที่ปฏิเสธ"); return; }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/submissions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reviewNote }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to review submission.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to review submission.");
    } finally { setBusy(false); }
  }
  return <div className="submission-actions">
    <label style={{width:"100%"}}>บันทึกการตรวจสอบ (ต้องระบุเมื่อปฏิเสธ)<textarea maxLength={2000} value={reviewNote} onChange={e=>setReviewNote(e.target.value)} /></label>
    <button className="btn" type="button" disabled={busy || !hasCoordinates} onClick={() => void review("APPROVED")}>Approve as draft</button>
    <button className="btn light" type="button" disabled={busy} onClick={() => void review("REJECTED")}>Reject</button>
    {!hasCoordinates && <small>Coordinates required for approval</small>}
    {error && <p role="alert" className="error-box">{error}</p>}
  </div>;
}
