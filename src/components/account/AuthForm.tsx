"use client";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, ArrowLeft, Eye, EyeOff, Mail, LockKeyhole, UserRound, LoaderCircle, Building2, Heart, Box, ShieldCheck, Sparkles } from "lucide-react";
import "./account.css";
import "./auth-experience.css";
import { safeAccountPath } from "@/lib/account-navigation";
type Values = { name: string; email: string; password: string };
export default function AuthForm({
  registering = false,
  googleEnabled = false,
}: {
  registering?: boolean;
  googleEnabled?: boolean;
}) {
  const {
    register,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = useForm<Values>();
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  const [demoRole, setDemoRole] = useState<string | null>(null);
  const router = useRouter();
  const q = useSearchParams();
  const callback = q.get("callbackUrl");
  const requested = safeAccountPath(callback);
  const safeCallback = requested ? `/account?next=${encodeURIComponent(requested)}` : "/account";

  async function loginDemo(role: "admin" | "owner" | "buyer") {
    setError("");
    setDemoRole(role);
    try {
      const demoConfig = {
        admin: { email: "admin@condoverse.local", target: "/admin" },
        owner: { email: "owner@condoverse.local", target: "/owner-analytics" },
        buyer: { email: "resident@condoverse.local", target: "/explore" },
      }[role];

      const result = await signIn("credentials", {
        email: demoConfig.email,
        password: "CondoDemo2026!",
        redirect: false,
        callbackUrl: demoConfig.target,
      });

      if (result?.error) {
        throw new Error("เข้าสู่ระบบ Demo ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
      }

      router.push(demoConfig.target);
      router.refresh();
    } catch (e: any) {
      setError(e?.message || "เข้าสู่ระบบ Demo ขัดข้อง");
      setDemoRole(null);
    }
  }
  async function submit(values: Values) {
    setError("");
    try {
      if (registering) {
        const r = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
      }
      const result = await signIn("credentials", {
        email: values.email,
        password: values.password,
        redirect: false,
        callbackUrl: safeCallback,
      });
      if (result?.error)
        throw new Error(
          "The email or password is incorrect. Please try again.",
        );
      router.push(safeCallback);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to sign in.");
    }
  }
  return (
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
        <div className="auth-benefits"><span><Box size={18} /> Explore in 3D</span><span><Heart size={18} /> Save your favourites</span></div>
      </section>
      <section className="auth-panel">
        <Link className="row muted auth-back" href="/explore">
          <ArrowLeft size={16} /> Back to residences
        </Link>
        <div className="auth-form">
          <span className="auth-emblem" aria-hidden="true"><Building2 size={25} /></span>
          <p className="eyebrow">WELCOME TO CONDOVERSE</p>
          <h2>{registering ? "Make yourself at home." : "Welcome back."}</h2>
          <p className="muted">
            {registering
              ? "Save the places you love. Take the next step when you’re ready."
              : "Your saved spaces and next steps, all in one place."}
          </p>
          <form className="stack" aria-busy={isSubmitting} onSubmit={handleSubmit(submit)}>
            {registering && (
              <div>
                <label htmlFor="name">Full name</label>
                <div className="auth-input-wrap"><UserRound className="auth-input-icon" size={18} aria-hidden="true" /><input
                  placeholder="Your full name"
                  id="name"
                  autoComplete="name"
                  {...register("name", { required: true, minLength: 2 })}
                /></div>
                {errors.name && (
                  <small role="alert">Please enter your full name.</small>
                )}
              </div>
            )}
            <div>
              <label htmlFor="email">Email address</label>
              <div className="auth-input-wrap"><Mail className="auth-input-icon" size={18} aria-hidden="true" /><input
                placeholder="you@example.com"
                id="email"
                type="email"
                autoComplete="email"
                required
                {...register("email", { required: true })}
              /></div>
            </div>
            <div>
              <label htmlFor="password">Password</label>
              <div className="password-field auth-input-wrap">
                <LockKeyhole className="auth-input-icon" size={18} aria-hidden="true" />
                <input
                  id="password"
                  placeholder={registering ? "Create a password" : "Enter your password"}
                  type={show ? "text" : "password"}
                  autoComplete={
                    registering ? "new-password" : "current-password"
                  }
                  required
                  minLength={10}
                  maxLength={72}
                  {...register("password", {
                    required: true,
                    minLength: 10,
                    maxLength: 72,
                  })}
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  aria-pressed={show}
                  aria-label={show ? "Hide password" : "Show password"}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {registering ? (
                <small className="muted">Use at least 10 characters.</small>
              ) : (
                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "6px" }}>
                  <Link href="/forgot-password" className="muted" style={{ fontSize: "0.85rem", textDecoration: "underline" }}>
                    ลืมรหัสผ่าน?
                  </Link>
                </div>
              )}
            </div>
            {error && (
              <div className="error-box" role="alert">
                {error}
              </div>
            )}
            <button type="submit" className="btn auth-submit auth-action" disabled={isSubmitting || Boolean(demoRole)} aria-busy={isSubmitting}>
              {isSubmitting
                ? "Please wait…"
                : registering
                  ? "Create your account"
                  : "Sign in"}
              {isSubmitting ? <LoaderCircle className="auth-spinner" size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
            </button>
          </form>

          {!registering && (
            <div className="demo-access-section" style={{ marginTop: "24px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  marginBottom: "14px",
                  color: "#9cb3c2",
                  fontSize: "11px",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                }}
              >
                <span style={{ flex: 1, height: "1px", background: "rgba(175, 198, 210, 0.2)" }} />
                <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#dfc598", fontWeight: 600 }}>
                  <Sparkles size={13} /> ทดลองใช้งานด่วน (1-Click Demo)
                </span>
                <span style={{ flex: 1, height: "1px", background: "rgba(175, 198, 210, 0.2)" }} />
              </div>

              <div style={{ display: "grid", gap: "8px" }}>
                <button
                  type="button"
                  className="demo-btn admin"
                  onClick={() => loginDemo("admin")}
                  disabled={Boolean(demoRole) || isSubmitting}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "12px",
                    border: "1px solid rgba(227, 184, 136, 0.35)",
                    background: "rgba(227, 184, 136, 0.08)",
                    color: "#f5dac0",
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "all 0.2s ease",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <ShieldCheck size={20} style={{ color: "#dfc598", flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: "13px", fontWeight: 600, color: "#fff" }}>
                        ผู้ดูแลระบบ (Admin Demo)
                      </div>
                      <div style={{ fontSize: "11px", color: "#b8c9d4" }}>
                        เข้าถึง Admin Studio, อนุมัติประกาศ, ดูภาพรวมระบบ
                      </div>
                    </div>
                  </div>
                  {demoRole === "admin" ? (
                    <LoaderCircle className="auth-spinner" size={16} />
                  ) : (
                    <span style={{ fontSize: "11px", color: "#dfc598", fontWeight: 600 }}>คลิกเดียวเข้าใช้งาน &rarr;</span>
                  )}
                </button>

                <button
                  type="button"
                  className="demo-btn owner"
                  onClick={() => loginDemo("owner")}
                  disabled={Boolean(demoRole) || isSubmitting}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "12px",
                    border: "1px solid rgba(56, 189, 248, 0.3)",
                    background: "rgba(56, 189, 248, 0.08)",
                    color: "#7dd3fc",
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "all 0.2s ease",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <Building2 size={20} style={{ color: "#38bdf8", flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: "13px", fontWeight: 600, color: "#fff" }}>
                        เจ้าของโครงการ (Property Owner)
                      </div>
                      <div style={{ fontSize: "11px", color: "#b8c9d4" }}>
                        ดูสถิติคนเข้าชม (Analytics), จัดการประกาศ, บูสต์โครงการ
                      </div>
                    </div>
                  </div>
                  {demoRole === "owner" ? (
                    <LoaderCircle className="auth-spinner" size={16} />
                  ) : (
                    <span style={{ fontSize: "11px", color: "#38bdf8", fontWeight: 600 }}>คลิกเดียวเข้าใช้งาน &rarr;</span>
                  )}
                </button>

                <button
                  type="button"
                  className="demo-btn buyer"
                  onClick={() => loginDemo("buyer")}
                  disabled={Boolean(demoRole) || isSubmitting}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "12px",
                    border: "1px solid rgba(74, 222, 128, 0.3)",
                    background: "rgba(74, 222, 128, 0.08)",
                    color: "#86efac",
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "all 0.2s ease",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <UserRound size={20} style={{ color: "#4ade80", flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: "13px", fontWeight: 600, color: "#fff" }}>
                        ลูกค้า / ผู้ซื้อ (Buyer Demo)
                      </div>
                      <div style={{ fontSize: "11px", color: "#b8c9d4" }}>
                        สำรวจห้อง 3D, ทดลองจองห้อง, ชำระเงินมัดจำ และเซ็นสัญญา
                      </div>
                    </div>
                  </div>
                  {demoRole === "buyer" ? (
                    <LoaderCircle className="auth-spinner" size={16} />
                  ) : (
                    <span style={{ fontSize: "11px", color: "#4ade80", fontWeight: 600 }}>คลิกเดียวเข้าใช้งาน &rarr;</span>
                  )}
                </button>
              </div>
            </div>
          )}
          {googleEnabled && (
            <div style={{ marginTop: "14px" }}>
              <button
                type="button"
                className="btn light"
                style={{ width: "100%", justifyContent: "center" }}
                onClick={() => signIn("google", { callbackUrl: safeCallback })}
              >
                ดำเนินการต่อด้วย Google
              </button>
            </div>
          )}
          <p className="auth-switch">
            {registering ? "Already feel at home?" : "New to CondoVerse?"}{" "}
            <Link
              href={`${registering ? "/login" : "/register"}${requested ? `?callbackUrl=${encodeURIComponent(requested)}` : ""}`}
            >
              {registering ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </div>
        <p className="auth-footnote">
          A considered approach to finding your next home.
        </p>
      </section>
    </main>
  );
}
