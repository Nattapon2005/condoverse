import EarthExperience from "@/components/earth/EarthExperience";
import { getProjects } from "@/lib/projects";
import { currentUser } from "@/lib/auth";
export const dynamic = "force-dynamic";
export default async function Home() {
  const projects = await getProjects().catch(() => null);
  const user = await currentUser().catch(() => null);
  return (
    <EarthExperience
      projects={projects || []}
      account={user ? { name: user.name, avatar: user.avatar, email: user.email, phone: user.phone, role: user.role } : null}
      error={
        projects
          ? undefined
          : "Residences are temporarily unavailable. Please check back shortly."
      }
    />
  );
}
