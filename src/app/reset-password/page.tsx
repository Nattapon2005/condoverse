"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole } from "lucide-react";
import "@/components/account/account.css";
import "@/components/account/auth-experience.css";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!token) {
      setError("ไม่พบรหัสยืนยัน (Token) กรุณาขอลิงก์รีเซ็ตรหัสผ่านใหม่");
      return;
    }
    if (password.length < 10) {
      setError("รหัสผ่านต้องมีอย่างน้อย 10 ตัวอักษร");
      return;
    }
    if (password !== confirm) {
      setError("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ไม่สามารถเปลี่ยนรหัสผ่านได้");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ไม่สามารถเปลี่ยนรหัสผ่านได้");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page auth-experience" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "32px 16px" }}>
      <section className="auth-panel" style={{ maxWidth: "480px", width: "100%", borderRadius: "20px", padding: "32px" }}>
        <Link className="row muted auth-back" href="/login">
          <ArrowLeft size={16} /> กลับไปหน้าเข้าสู่ระบบ
        </Link>
        <div className="auth-form" style={{ marginTop: "20px" }}>
          <p className="eyebrow">NEW PASSWORD</p>
          <h2>ตั้งรหัสผ่านใหม่</h2>
          <p className="muted">กำหนดรหัสผ่านใหม่ความยาวอย่างน้อย 10 ตัวอักษรสำหรับบัญชีของคุณ</p>

          {done ? (
            <div className="stack" style={{ marginTop: "20px" }}>
              <div style={{ padding: "16px", borderRadius: "12px", background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.35)", display: "flex", gap: "10px", alignItems: "flex-start" }}>
                <CheckCircle2 size={20} style={{ flexShrink: 0, color: "#4ade80" }} />
                <div>
                  <strong>เปลี่ยนรหัสผ่านสำเร็จ</strong>
                  <p style={{ margin: "4px 0 0", fontSize: "0.92rem" }}>คุณสามารถใช้รหัสผ่านใหม่เพื่อเข้าสู่ระบบได้ทันที</p>
                </div>
              </div>
              <Link href="/login" className="btn" style={{ justifyContent: "center" }}>
                เข้าสู่ระบบเลย <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <form className="stack" onSubmit={onSubmit} style={{ marginTop: "20px" }}>
              <div>
                <label htmlFor="new-password">รหัสผ่านใหม่</label>
                <div className="password-field auth-input-wrap">
                  <LockKeyhole className="auth-input-icon" size={18} aria-hidden="true" />
                  <input
                    id="new-password"
                    type={show ? "text" : "password"}
                    required
                    minLength={10}
                    maxLength={72}
                    placeholder="อย่างน้อย 10 ตัวอักษร"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}>
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="confirm-password">ยืนยันรหัสผ่านใหม่</label>
                <div className="auth-input-wrap">
                  <LockKeyhole className="auth-input-icon" size={18} aria-hidden="true" />
                  <input
                    id="confirm-password"
                    type={show ? "text" : "password"}
                    required
                    minLength={10}
                    maxLength={72}
                    placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </div>
              </div>
              {error && <div className="error-box" role="alert">{error}</div>}
              <button type="submit" className="btn auth-submit" disabled={busy}>
                {busy ? "กำลังบันทึก…" : "บันทึกรหัสผ่านใหม่"}
                <ArrowRight size={18} />
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}

