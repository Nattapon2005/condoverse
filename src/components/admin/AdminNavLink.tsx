"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export default function AdminNavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const path = usePathname();
  const active = path.replace(/\/$/, "") === href.replace(/\/$/, "");
  return <Link href={href} aria-current={active ? "page" : undefined}>{children}</Link>;
}
