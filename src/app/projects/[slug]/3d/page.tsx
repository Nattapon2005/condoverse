import { Header } from "@/components/Header";
import { notFound } from "next/navigation";
import { getProject } from "@/lib/projects";
import CondoExperience from "@/components/condo3d/CondoExperience";
export const dynamic = "force-dynamic";
export default async function BuildingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const p = await getProject((await params).slug);
  if (!p) notFound();
  return <><Header /><CondoExperience initial={p} /></>;
}
