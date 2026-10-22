import { z } from "zod";
import { db } from "./db";
import { AppError } from "./security";
import { validateMappingTarget } from "./models";
import { coordinate } from "./geocoding";
import { addressMatches } from "./geography";
import { projectDetailFields, roomDetailFields, rentalTermsValid } from "./property-details";
import type { Prisma } from "@prisma/client";
const id = z.string().min(1).max(191),
  text = z.string().trim().min(1).max(190),
  optionalId = z
    .union([id, z.literal(""), z.null()])
    .transform((v) => v || null);
const url = z
  .string()
  .refine(
    (v) => (v.startsWith("/") && !v.startsWith("//")) || /^https:\/\//.test(v),
    "Use a local path or HTTPS URL",
  );
const json = z
  .union([z.record(z.string(), z.unknown()), z.array(z.unknown()), z.null()])
  .optional();
export const entitySchemas = {
  projects: z.object({
    ...projectDetailFields,
    name: text,
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    description: z.string().max(20000),
    address: text,
    subdistrict: z.string().trim().max(190).nullable().optional(),
    postalCode: z.string().trim().max(20).nullable().optional(),
    contactName: z.string().trim().max(190).nullable().optional(),
    contactPhone: z.string().trim().max(30).nullable().optional(),
    district: text,
    province: text,
    country: text,
    latitude: coordinate(-90, 90),
    longitude: coordinate(-180, 180),
    startingPrice: z.coerce.number().positive().max(999999999999),
    coverImage: url,
    gallery: z.array(url).optional(),
    amenities: z.array(text).optional(),
    sequence: z
      .object({
        pattern: url,
        frameCount: z.number().int().min(1).max(10000),
        mobilePattern: url.optional(),
        mobileFrameCount: z.number().int().positive().optional(),
      })
      .nullable()
      .optional(),
    status: z.enum(["ACTIVE", "ARCHIVED"]),
    published: z.boolean(),
  }).refine(addressMatches, { message: "จังหวัด อำเภอ ตำบล หรือรหัสไปรษณีย์ไม่สัมพันธ์กัน", path: ["province"] }).refine(rentalTermsValid, { message: "กรุณาระบุค่าเช่ารายเดือน", path: ["rentalPrice"] }),
  buildings: z.object({
    projectId: id,
    name: text,
    slug: z.string().regex(/^[a-z0-9-]+$/),
    description: z.string().max(10000),
    floorCount: z.coerce.number().int().min(1).max(200),
    modelAssetId: optionalId,
    status: z.enum(["ACTIVE", "ARCHIVED"]),
  }),
  floors: z.object({
    buildingId: id,
    floorNumber: z.coerce.number().int().min(1).max(200),
    name: text,
    modelAssetId: optionalId,
  }),
  rooms: z.object({
    ...roomDetailFields,
    floorId: id,
    roomTypeId: id,
    roomNumber: text,
    price: z.coerce.number().positive().max(999999999999),
    status: z.enum(["AVAILABLE", "RESERVED", "SOLD", "MAINTENANCE", "HIDDEN"]),
    direction: text,
    viewDescription: z.string().max(2000),
    published: z.boolean(),
    gallery: z.array(url).optional(),
    panoramas: z
      .array(
        z.object({
          name: text,
          url,
          hotspots: z
            .array(
              z.object({
                label: text,
                target: text,
                position: z.tuple([z.number(), z.number(), z.number()]),
              }),
            )
            .optional(),
        }),
      )
      .optional(),
  }).refine(rentalTermsValid, { message: "กรุณาระบุค่าเช่ารายเดือน", path: ["rentalPrice"] }),
  "room-types": z.object({
    name: text,
    description: z.string().max(10000),
    bedrooms: z.coerce.number().int().min(0).max(10),
    bathrooms: z.coerce.number().int().min(1).max(10),
    sizeSqm: z.coerce.number().min(10).max(2000),
    modelAssetId: optionalId,
    floorPlanAssetId: optionalId,
    gallery: z.array(url).optional(),
    hotspots: z
      .array(
        z.object({
          label: text,
          position: z.tuple([z.number(), z.number(), z.number()]),
        }),
      )
      .optional(),
  }),
  assets: z.object({
    name: text,
    type: z.enum([
      "IMAGE",
      "GLB",
      "GLTF",
      "PANORAMA",
      "FLOOR_PLAN",
      "SEQUENCE",
      "VIDEO",
      "TEXTURE",
    ]),
    url,
    projectId: optionalId,
    metadata: json,
  }),
  mappings: z.object({
    assetId: id,
    nodeName: text,
    floorId: optionalId,
    roomId: optionalId,
  }),
};
export type Entity = keyof typeof entitySchemas;
type Delegate = {
  findMany: (args?: Record<string, unknown>) => Promise<unknown[]>;
  findUnique: (
    args: Record<string, unknown>,
  ) => Promise<Record<string, unknown> | null>;
  create: (args: Record<string, unknown>) => Promise<unknown>;
  update: (args: Record<string, unknown>) => Promise<unknown>;
  delete: (args: Record<string, unknown>) => Promise<unknown>;
};
export function delegate(entity: string, client: Prisma.TransactionClient = db): Delegate {
  const models = {
    projects: client.project,
    buildings: client.building,
    floors: client.floor,
    rooms: client.room,
    "room-types": client.roomType,
    assets: client.asset,
    mappings: client.modelMapping,
  };
  if (!(entity in models)) throw new AppError("Unknown collection.", 404);
  return models[entity as Entity] as unknown as Delegate;
}
export async function validateRelations(
  entity: string,
  data: Record<string, unknown>,
) {
  if (data.modelAssetId) {
    const asset = await db.asset.findUnique({
      where: { id: String(data.modelAssetId) },
    });
    if (!asset || !["GLB", "GLTF"].includes(asset.type))
      throw new AppError("Choose a GLB or GLTF model asset.");
  }
  if (data.floorPlanAssetId) {
    const a = await db.asset.findUnique({
      where: { id: String(data.floorPlanAssetId) },
    });
    if (!a || !["FLOOR_PLAN", "IMAGE"].includes(a.type))
      throw new AppError("Choose a floor plan image.");
  }
  if (entity === "mappings") {
    validateMappingTarget(data);
    const asset = await db.asset.findUnique({
      where: { id: String(data.assetId) },
    });
    const metadata = asset?.metadata as { nodes?: string[] } | null;
    if (!asset || !metadata?.nodes?.includes(String(data.nodeName)))
      throw new AppError(
        "This node is not present in the imported model. Upload the model to extract its node list.",
      );
    const floor = data.floorId
      ? await db.floor.findUnique({
          where: { id: String(data.floorId) },
          include: { building: true },
        })
      : null;
    const room = data.roomId
      ? await db.room.findUnique({
          where: { id: String(data.roomId) },
          include: { floor: { include: { building: true } } },
        })
      : null;
    if (!floor && !room)
      throw new AppError("The mapping target does not exist.");
    const projectId =
      floor?.building.projectId || room?.floor.building.projectId;
    if (asset.projectId && projectId !== asset.projectId)
      throw new AppError(
        "The model and selection must belong to the same project.",
      );
  }
}
