"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Box, Building2, CheckCircle2, Eye, EyeOff, Heart, LoaderCircle, LockKeyhole, ShieldCheck } from "lucide-react";
import { Header } from "@/components/Header";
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
            <span className="auth-emblem" aria-hidden="true"><ShieldCheck size={25} /></span>
            <p className="eyebrow">SECURITY</p>
            <h2>ตั้งรหัสผ่านใหม่</h2>
            <p className="muted">
              กำหนดรหัสผ่านใหม่ความยาวอย่างน้อย 10 ตัวอักษรสำหรับบัญชี CondoVerse ของคุณ
            </p>

            {done ? (
              <div className="stack" style={{ gap: "16px" }}>
                <div style={{ padding: "16px", borderRadius: "12px", background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.35)", display: "flex", gap: "12px", alignItems: "flex-start" }}>
                  <CheckCircle2 size={22} style={{ flexShrink: 0, color: "#4ade80", marginTop: "2px" }} />
                  <div>
                    <strong style={{ color: "#fff" }}>เปลี่ยนรหัสผ่านสำเร็จ</strong>
                    <p style={{ margin: "4px 0 0", fontSize: "0.92rem", color: "#d1fae5", lineHeight: 1.5 }}>
                      รหัสผ่านใหม่ของคุณพร้อมใช้งานแล้ว สามารถเข้าสู่ระบบได้ทันที
                    </p>
                  </div>
                </div>

                <Link href="/login" className="btn auth-submit auth-action" style={{ textDecoration: "none" }}>
                  เข้าสู่ระบบเลย <ArrowRight size={18} />
                </Link>
              </div>
            ) : (
              <form className="stack" onSubmit={onSubmit}>
                <div>
                  <label htmlFor="new-password">New password</label>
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
                  <label htmlFor="confirm-password">Confirm new password</label>
                  <div className="password-field auth-input-wrap">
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

                {error && (
                  <div className="error-box" role="alert">
                    {error}
                  </div>
                )}

                <button type="submit" className="btn auth-submit auth-action" disabled={busy} aria-busy={busy}>
                  {busy ? "กำลังบันทึก…" : "บันทึกรหัสผ่านใหม่"}
                  {busy ? <LoaderCircle className="auth-spinner" size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
                </button>

                <p className="auth-switch">
                  กลับไปหน้าเข้าสู่ระบบ? <Link href="/login">เข้าสู่ระบบที่นี่</Link>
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

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
