import { resolveProjectOverview } from "./project-overview";
import { db } from "./db";
import { serialize } from "./format";
import type { ProjectData, RoomData } from "./types";
export const publicRoomWhere = {
  published: true,
  status: { notIn: ["HIDDEN", "MAINTENANCE"] as ("HIDDEN" | "MAINTENANCE")[] },
  floor: {
    building: {
      status: "ACTIVE",
      project: { published: true, status: "ACTIVE" },
    },
  },
};
const model = { include: { mappings: true } };
export const roomTypeInclude = { modelAsset: model, floorPlanAsset: true };
export function publicProject<T extends Record<string, unknown>>(project: T): T {
  const result = { ...project };
  const allowed = Array.isArray(project.publicContactFields) ? project.publicContactFields : [];
  for (const key of ["contactName","contactPhone","contactEmail","contactLine"]) if (!allowed.includes(key)) delete result[key];
  for (const key of ["publicContactFields","lastVerifiedBy","duplicateKey","documents"]) delete result[key];
  return result;
}
export async function getProjects(): Promise<ProjectData[]> {
  const projects = await db.project.findMany({
    where: { published: true, status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    include: {
      buildings: {
        where: { status: "ACTIVE" },
        include: {
          floors: {
            include: {
              rooms: { where: publicRoomWhere, select: { status: true } },
            },
          },
        },
      },
    },
  });
  const now = Date.now();
  return projects
    .map((p) => {
      const rooms = p.buildings.flatMap((b) => b.floors.flatMap((f) => f.rooms));
      return serialize({
        ...publicProject(p),
        buildings: undefined,
        roomCount: rooms.length,
        availableRoomCount: rooms.filter((r) => r.status === "AVAILABLE").length,
      });
    })
    .sort((a, b) => {
      const aBoosted = a.boostedUntil && new Date(a.boostedUntil).getTime() > now ? 1 : 0;
      const bBoosted = b.boostedUntil && new Date(b.boostedUntil).getTime() > now ? 1 : 0;
      return bBoosted - aBoosted;
    });
}
export async function getProject(slug: string): Promise<ProjectData | null> {
  const p = await db.project.findFirst({
    where: { slug, published: true, status: "ACTIVE" },
    include: {
      assets: { where: { type: "GLB", url: { endsWith: "/models/project.glb" } }, orderBy: { createdAt: "desc" } },
      buildings: {
        where: { status: "ACTIVE" },
        include: {
          modelAsset: model,
          floors: {
            orderBy: { floorNumber: "asc" },
            include: {
              modelAsset: model,
              rooms: {
                where: publicRoomWhere,
                orderBy: { roomNumber: "asc" },
                include: { roomType: { include: roomTypeInclude } },
              },
            },
          },
        },
      },
    },
  });
  if (!p) return null;
  const rooms = p.buildings.flatMap((b) => b.floors.flatMap((f) => f.rooms));
  const { assets, ...project } = p;
  return serialize({
    ...publicProject(project),
    overview: resolveProjectOverview(serialize(assets), serialize(p.buildings)),
    roomCount: rooms.length,
    availableRoomCount: rooms.filter((r) => r.status === "AVAILABLE").length,
  });
}
export async function getRoom(id: string): Promise<RoomData | null> {
  const room = await db.room.findFirst({
      where: { id, ...publicRoomWhere },
      include: {
        roomType: { include: roomTypeInclude },
        floor: { include: { building: { include: { project: true } } } },
      },
    });
  if (!room) return null;
  return serialize({ ...room, floor: { ...room.floor, building: { ...room.floor.building, project: publicProject(room.floor.building.project) } } });
}
