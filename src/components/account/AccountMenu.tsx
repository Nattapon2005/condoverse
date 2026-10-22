"use client";
import Link from "next/link";
import { UserRound } from "lucide-react";
import AccountSettings from "./AccountSettings";
import type { ProfileUser } from "./ProfileEditor";

export default function AccountMenu({ user }: { user?: ProfileUser | null }) {
  return user ? <AccountSettings user={user} admin={user.role === "ADMIN"} variant="avatar" /> : <Link href="/login" className="icon-btn account-signin auth-action" aria-label="เข้าสู่ระบบหรือสมัครสมาชิก"><UserRound size={18} aria-hidden="true" /><span className="auth-login-label">Log in</span></Link>;
}
