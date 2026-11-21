import Link from "next/link";
import AccountMenu from "@/components/account/AccountMenu";
import NotificationBell from "@/components/account/NotificationBell";
import type { ProfileUser } from "@/components/account/ProfileEditor";

/** Shared public navigation, including the client-rendered Earth experience. */
export default function SiteNavigation({ user }: { user?: ProfileUser | null }) {
  return <header id="condoverse-navigation" className="site-header">
    <Link href="/" className="brand">CONDOVERSE</Link>
    <nav aria-label="Main navigation">
      <Link href="/">Explore</Link>
      <Link href="/explore">Residences</Link>
      <Link href="/favorites">Saved</Link>
      {user && <NotificationBell />}
      <AccountMenu user={user} />
      <Link href="/list-your-condo" className="site-navigation-owner">ลงคอนโด</Link>
    </nav>
  </header>;
}
