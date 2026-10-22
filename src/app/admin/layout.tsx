import Avatar from "@/components/account/Avatar";
import AccountSettings from "@/components/account/AccountSettings";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { SignOut } from "@/components/account/AccountActions";
import {
  LayoutDashboard,
  Building2,
  Layers,
  DoorOpen,
  Shapes,
  Image,
  Bookmark,
  Users,
  Box,
  ArrowUpRight,
  Sparkles,
  Bell,
} from "lucide-react";
import "./admin.css";
import "./studio.css";
import "./community.css";
import AdminNavLink from "@/components/admin/AdminNavLink";
export const dynamic = "force-dynamic";
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await currentUser();
  if (!user) redirect("/login?callbackUrl=/admin");
  if (user.role !== "ADMIN") redirect("/dashboard");
  const nav = [
    ["", "Overview", LayoutDashboard],
    ["data-quality", "Data quality", Layers],
    ["history", "Change history", Bookmark],
    ["projects", "Projects", Building2],
    ["submissions", "Submissions", Bookmark],
    ["owner-subscriptions", "Owner packages", Layers],
    ["buildings", "Buildings", Building2],
    ["floors", "Floors", Layers],
    ["rooms", "Residences", DoorOpen],
    ["room-types", "Room types", Shapes],
    ["assets", "Asset library", Image],
    ["mappings", "Model mapping", Box],
    ["bookings", "Reservations", Bookmark],
    ["users", "People", Users],
    ["profile", "My profile", Users],
  ] as const;
  return (
    <div className="admin-layout">
      <nav className="studio-rail" aria-label="Workspace shortcuts">
        <Link href="/admin" aria-label="Studio overview" className="studio-rail-brand"><Box size={25} /></Link>
        <Link href="/admin/projects" aria-label="Projects"><Building2 size={22} /></Link>
        <Link href="/admin/rooms" aria-label="Residences"><DoorOpen size={22} /></Link>
        <Link href="/admin/assets" aria-label="Asset library"><Shapes size={22} /></Link>
        <Link href="/admin/submissions" aria-label="Submissions"><Sparkles size={22} /></Link>
        <Link href="/admin/profile" aria-label="My profile" className="studio-rail-account"><Avatar name={user.name} avatar={user.avatar} /></Link>
      </nav>
      <aside className="admin-sidebar">
        <Link href="/admin" className="brand">
          CONDOVERSE<span>STUDIO</span>
        </Link>
        <span className="admin-nav-label">WORKSPACE</span>
        <nav>
          {nav.map(([path, label, Icon]) => (
            <AdminNavLink key={path} href={`/admin/${path}`}>
              <Icon size={17} />
              {label}
            </AdminNavLink>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <Link href="/" className="row">
            View customer site <ArrowUpRight size={15} />
          </Link>
          <div className="admin-user">
            <Avatar name={user.name} avatar={user.avatar} />
            <div>
              {user.name}
              <small>Administrator</small>
            </div>
          </div>
          <SignOut />
        </div>
      </aside>
      <div className="admin-workspace">
        <header className="admin-header">
          <span><span className="studio-header-muted">Workspace / </span>Residence management</span>
          <div className="row">
            <span className="admin-live">CondoVerse Studio</span>
            <Link href="/admin/bookings" aria-label="Reservation requests"><Bell size={18} /></Link>
            <Link href="/admin/profile">My profile</Link><AccountSettings user={user} admin />
          </div>
        </header>
        <main className="admin-main">{children}</main>
      </div>
    </div>
  );
}
