"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from "lucide-react";
import "@/components/account/account.css";
import "@/components/account/auth-experience.css";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [sandboxUrl, setSandboxUrl] = useState("");

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSandboxUrl("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ไม่สามารถส่งคำขอได้");
      setMessage(data.message);
      if (data.sandboxResetUrl) setSandboxUrl(data.sandboxResetUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ไม่สามารถส่งคำขอได้");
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
          <p className="eyebrow">ACCOUNT RECOVERY</p>
          <h2>ลืมรหัสผ่าน?</h2>
          <p className="muted">กรอกอีเมลที่ใช้สมัครสมาชิก ระบบจะส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ให้คุณภายในไม่กี่วินาที</p>

          {message ? (
            <div className="stack" style={{ marginTop: "20px" }}>
              <div style={{ padding: "16px", borderRadius: "12px", background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.35)", display: "flex", gap: "10px", alignItems: "flex-start" }}>
                <CheckCircle2 size={20} style={{ flexShrink: 0, color: "#4ade80" }} />
                <div>
                  <strong>ส่งคำขอเรียบร้อยแล้ว</strong>
                  <p style={{ margin: "4px 0 0", fontSize: "0.92rem" }}>{message}</p>
                </div>
              </div>
              {sandboxUrl && (
                <div style={{ padding: "14px", borderRadius: "12px", background: "rgba(167,139,250,0.12)", border: "1px solid rgba(167,139,250,0.35)" }}>
                  <small style={{ display: "block", marginBottom: "8px", opacity: 0.85 }}>โหมดทดสอบ (Sandbox Email): คลิกลิงก์ด้านล่างเพื่อตั้งรหัสผ่านใหม่</small>
                  <Link href={sandboxUrl} className="btn" style={{ width: "100%", justifyContent: "center" }}>
                    ไปหน้าตั้งรหัสผ่านใหม่ <ArrowRight size={16} />
                  </Link>
                </div>
              )}
              <Link href="/login" className="btn light" style={{ justifyContent: "center" }}>
                กลับไปหน้าเข้าสู่ระบบ
              </Link>
            </div>
          ) : (
            <form className="stack" onSubmit={onSubmit} style={{ marginTop: "20px" }}>
              <div>
                <label htmlFor="reset-email">อีเมลของคุณ</label>
                <div className="auth-input-wrap">
                  <Mail className="auth-input-icon" size={18} aria-hidden="true" />
                  <input
                    id="reset-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>
              {error && <div className="error-box" role="alert">{error}</div>}
              <button type="submit" className="btn auth-submit" disabled={busy}>
                {busy ? "กำลังส่งลิงก์…" : "ส่งลิงก์ตั้งรหัสผ่านใหม่"}
                <ArrowRight size={18} />
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}

