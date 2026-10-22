import type { ReactNode } from "react";
import { Header, Footer } from "@/components/Header";
import { currentUser } from "@/lib/auth";
import MemberSidebar from "./MemberSidebar";
import MemberMotion from "./MemberMotion";
import "@/app/explore/explore-theme.css";
import "@/app/favorites/saved.css";
import "./member.css";
import "./member-tech.css";

export default async function MemberShell({ active, children }: { active: string; children: ReactNode }) {
  const user = await currentUser();
  return <div className="explore-universe saved-residences member-universe">
    <Header />
    <MemberMotion>
      <div className="shell member-stage">
        <MemberSidebar active={active} user={user ? { name: user.name, avatar: user.avatar } : null} />
        <main className="member-main">{children}</main>
      </div>
      <Footer />
    </MemberMotion>
  </div>;
}
