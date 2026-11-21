import { notFound } from "next/navigation";
import FutureProject from "@/components/project/FutureProject";
import ProjectViewTracker from "@/components/project/ProjectViewTracker";
import { getProject } from "@/lib/projects";
import "../../residences.css";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const p = await getProject((await params).slug);
  if (!p) return { title: "Residence not found" };
  return {
    title: p.name,
    description: p.description,
    openGraph: {
      title: p.name,
      description: p.description,
      images: [
        new URL(
          p.coverImage,
          process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
        ).href,
      ],
    },
  };
}
export default async function Project({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const p = await getProject((await params).slug);
  if (!p) notFound();
  return <><ProjectViewTracker slug={p.slug} /><FutureProject project={p} /></>;
}
