import { notFound } from "next/navigation";
import { getRoom } from "@/lib/projects";
import RoomViewer from "@/components/condo3d/room/RoomViewer";
export const dynamic = "force-dynamic";
export default async function Room3D({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const room = await getRoom((await params).id);
  if (!room) notFound();
  return <RoomViewer room={room} />;
}
