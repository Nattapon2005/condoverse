import Link from "next/link";
import AccountMenu from "@/components/account/AccountMenu";
import NotificationBell from "@/components/account/NotificationBell";
import type { ProfileUser } from "@/components/account/ProfileEditor";
import { ShieldCheck } from "lucide-react";

/** Shared public navigation, including the client-rendered Earth experience. */
export default function SiteNavigation({ user }: { user?: ProfileUser | null }) {
  return (
    <header id="condoverse-navigation" className="site-header">
      <Link href="/" className="brand">
        CONDOVERSE
      </Link>
      <nav aria-label="Main navigation">
        <Link href="/">Explore</Link>
        <Link href="/explore">Residences</Link>
        <Link href="/favorites">Saved</Link>
        {user?.role === "ADMIN" && (
          <Link
            href="/admin"
            className="site-navigation-admin"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "4px 12px",
              borderRadius: "20px",
              background: "linear-gradient(135deg, rgba(227, 184, 136, 0.25), rgba(227, 184, 136, 0.08))",
              border: "1px solid rgba(227, 184, 136, 0.55)",
              color: "#f5dac0",
              fontSize: "0.8rem",
              fontWeight: 600,
              letterSpacing: "0.05em",
            }}
          >
            <ShieldCheck size={14} /> Admin
          </Link>
        )}
        {user && <NotificationBell />}
        <AccountMenu user={user} />
        <Link href="/list-your-condo" className="site-navigation-owner">
          ลงคอนโด
        </Link>
      </nav>
    </header>
  );
}
