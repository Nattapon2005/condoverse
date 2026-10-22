import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { currentUser } from "@/lib/auth";
import SiteNavigation from "@/components/SiteNavigation";
export async function Header() {
  const user = await currentUser();
  return <SiteNavigation user={user} />;
}
export function Footer() {
  return (
    <footer className="footer">
      <span>© {new Date().getFullYear()} CondoVerse</span>
      <span>Explore real living, anywhere.</span>
      <Link href="/explore" className="row">
        Find your place <ArrowUpRight size={15} />
      </Link>
    </footer>
  );
}
