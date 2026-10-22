import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import {requireAdminPage} from '@/lib/auth';
import { delegate } from "@/lib/admin";
import { serialize } from "@/lib/format";
import AdminCollection from "@/components/admin/AdminCollection";
import {
  configs,
  type Lookups,
  type RecordData,
} from "@/components/admin/config";
export default async function Collection({
  params,
  searchParams,
}: {
  params: Promise<{ entity: string }>;
  searchParams: Promise<{ customer?: string; edit?: string }>;
}) {
  await requireAdminPage();
  const { entity } = await params;
  const { customer, edit } = await searchParams;
  if (!configs[entity]) notFound();
  let records: unknown[];
  if (entity === "users") {
    records = (
      await db.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          createdAt: true,
          _count: { select: { bookings: true } },
        },
      })
    ).map((u) => ({ ...u, bookingCount: u._count.bookings }));
  } else if (entity === "bookings") {
    records = (
      await db.booking.findMany({
        where: customer ? { user: { email: customer } } : {},
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { name: true, email: true } },
          room: {
            include: {
              floor: { include: { building: { include: { project: true } } } },
            },
          },
        },
      })
    ).map((b) => ({
      ...b,
      customer: `${b.user.name} · ${b.user.email}`,
      residence: `${b.room.floor.building.project.name} / ${b.room.floor.building.name} / ${b.room.floor.name} / ${b.room.roomNumber}`,
    }));
  } else records = await delegate(entity).findMany();
  const [projects, buildings, floors, rooms, roomTypes, assets] =
    await Promise.all([
      db.project.findMany({ select: { id: true, name: true } }),
      db.building.findMany({
        include: { project: { select: { name: true } } },
      }),
      db.floor.findMany({
        include: {
          building: { include: { project: { select: { name: true } } } },
        },
      }),
      db.room.findMany({
        include: {
          floor: {
            include: {
              building: { include: { project: { select: { name: true } } } },
            },
          },
        },
      }),
      db.roomType.findMany({ select: { id: true, name: true } }),
      db.asset.findMany({
        select: { id: true, name: true, type: true, metadata: true },
      }),
    ]);
  const lookups: Lookups = serialize({
    projects,
    buildings: buildings.map((b) => ({
      id: b.id,
      name: `${b.project.name} / ${b.name}`,
    })),
    floors: floors.map((f) => ({
      id: f.id,
      name: `${f.building.project.name} / ${f.building.name} / ${f.name}`,
    })),
    rooms: rooms.map((r) => ({
      id: r.id,
      name: `${r.floor.building.project.name} / ${r.floor.building.name} / ${r.roomNumber}`,
    })),
    "room-types": roomTypes,
    models: assets.filter((a) => ["GLB", "GLTF"].includes(a.type)),
    images: assets.filter((a) => ["IMAGE", "FLOOR_PLAN"].includes(a.type)),
  });
  return (
    <AdminCollection
      entity={entity}
      records={serialize(records) as RecordData[]}
      lookups={lookups}
      initialEditId={entity === "projects" ? edit : undefined}
    />
  );
}
