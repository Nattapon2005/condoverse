import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { errorResponse, sameOrigin } from "@/lib/security";
import { audit } from "@/lib/audit";
const schema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("floors"),
      buildingId: z.string().min(1),
      from: z.number().int().min(1),
      to: z.number().int().max(200),
    })
    .refine((v) => v.to >= v.from),
  z.object({
    kind: z.literal("rooms"),
    floorId: z.string().min(1),
    roomTypeId: z.string().min(1),
    count: z.number().int().min(1).max(100),
    price: z.number().positive(),
    prefix: z.string().max(20),
  }),
]);
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const actor = await requireAdmin();
    const d = schema.parse(await req.json());
    if (d.kind === "floors")
      return Response.json(
        await db.$transaction(async tx => { const result = await tx.floor.createMany({
          data: Array.from({ length: d.to - d.from + 1 }, (_, i) => ({
            buildingId: d.buildingId,
            floorNumber: d.from + i,
            name: `Floor ${String(d.from + i).padStart(2, "0")}`,
          })),
          skipDuplicates: true,
        }); await audit(tx,actor,"floors",d.buildingId,"BULK_CREATE",null,{...d,...result}); return result; }),
      );
    return Response.json(
      await db.$transaction(async tx => { const result = await tx.room.createMany({
        data: Array.from({ length: d.count }, (_, i) => ({
          floorId: d.floorId,
          roomTypeId: d.roomTypeId,
          roomNumber: `${d.prefix}${String(i + 1).padStart(2, "0")}`,
          price: d.price,
          status: "AVAILABLE",
          direction: "East",
          viewDescription: "City view",
        })),
        skipDuplicates: true,
      }); await audit(tx,actor,"rooms",d.floorId,"BULK_CREATE",null,{...d,...result}); return result; }),
    );
  } catch (e) {
    return errorResponse(e);
  }
}
