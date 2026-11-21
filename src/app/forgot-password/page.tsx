"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Box, Building2, CheckCircle2, Heart, KeyRound, LoaderCircle, Mail } from "lucide-react";
import { Header } from "@/components/Header";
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
    <>
      <Header />
      <main className="auth-page auth-experience">
        <section className="auth-visual">
          <div className="auth-photo" aria-hidden="true" />
          <Link href="/" className="brand">
            CONDOVERSE
          </Link>
          <div className="auth-story">
            <span className="auth-story-marker"><Building2 size={15} /> A WORLD OF EXCEPTIONAL HOMES</span>
            <p className="eyebrow">A BETTER PLACE TO LIVE</p>
            <h1>
              Your next chapter.
              <br />A place of your own.
            </h1>
            <p>
              Extraordinary residences.
              <br />A different perspective.
            </p>
          </div>
          <div className="auth-benefits">
            <span><Box size={18} /> Explore in 3D</span>
            <span><Heart size={18} /> Save your favourites</span>
          </div>
        </section>

        <section className="auth-panel">
          <Link className="row muted auth-back" href="/login">
            <ArrowLeft size={16} /> กลับไปหน้าเข้าสู่ระบบ
          </Link>

          <div className="auth-form">
            <span className="auth-emblem" aria-hidden="true"><KeyRound size={25} /></span>
            <p className="eyebrow">ACCOUNT RECOVERY</p>
            <h2>ลืมรหัสผ่าน?</h2>
            <p className="muted">
              กรอกอีเมลที่คุณใช้สมัครสมาชิก ระบบจะส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ให้คุณทันที
            </p>

            {message ? (
              <div className="stack" style={{ gap: "16px" }}>
                <div style={{ padding: "16px", borderRadius: "12px", background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.35)", display: "flex", gap: "12px", alignItems: "flex-start" }}>
                  <CheckCircle2 size={22} style={{ flexShrink: 0, color: "#4ade80", marginTop: "2px" }} />
                  <div>
                    <strong style={{ color: "#fff" }}>ส่งคำขอเรียบร้อยแล้ว</strong>
                    <p style={{ margin: "4px 0 0", fontSize: "0.92rem", color: "#d1fae5", lineHeight: 1.5 }}>{message}</p>
                  </div>
                </div>

                {sandboxUrl && (
                  <div style={{ padding: "16px", borderRadius: "12px", background: "rgba(167,139,250,0.15)", border: "1px solid rgba(167,139,250,0.4)" }}>
                    <small style={{ display: "block", marginBottom: "10px", color: "#ddd6fe" }}>โหมดทดสอบ (Sandbox): คลิกลิงก์ด้านล่างเพื่อตั้งรหัสผ่านใหม่ได้ทันที</small>
                    <Link href={sandboxUrl} className="btn auth-submit auth-action" style={{ textDecoration: "none" }}>
                      ไปหน้าตั้งรหัสผ่านใหม่ <ArrowRight size={18} />
                    </Link>
                  </div>
                )}

                <p className="auth-switch">
                  กลับไปหน้าเข้าสู่ระบบ? <Link href="/login">เข้าสู่ระบบที่นี่</Link>
                </p>
              </div>
            ) : (
              <form className="stack" onSubmit={onSubmit}>
                <div>
                  <label htmlFor="reset-email">Email address</label>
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

                {error && (
                  <div className="error-box" role="alert">
                    {error}
                  </div>
                )}

                <button type="submit" className="btn auth-submit auth-action" disabled={busy} aria-busy={busy}>
                  {busy ? "กำลังส่งลิงก์…" : "ส่งลิงก์ตั้งรหัสผ่านใหม่"}
                  {busy ? <LoaderCircle className="auth-spinner" size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
                </button>

                <p className="auth-switch">
                  นึกรหัสผ่านได้แล้ว? <Link href="/login">กลับไปเข้าสู่ระบบ</Link>
                </p>
              </form>
            )}
          </div>

          <p className="auth-footnote">
            A considered approach to finding your next home.
          </p>
        </section>
      </main>
    </>
  );
}
