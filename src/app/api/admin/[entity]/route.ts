import { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import {
  delegate,
  entitySchemas,
  type Entity,
  validateRelations,
} from "@/lib/admin";
import { AppError, errorResponse, sameOrigin } from "@/lib/security";
import { db } from "@/lib/db";
import { changeBooking } from "@/lib/bookings";
import { z } from "zod";
import { saveAdminRecord, removeAdminRecord, mutationOptions } from "@/lib/admin-mutations";
import { audit } from "@/lib/audit";
import { rentalTermsValid } from "@/lib/property-details";
type Context = { params: Promise<{ entity: string }> };
export async function GET(_: Request, { params }: Context) {
  try {
    await requireAdmin();
    const { entity } = await params;
    if (entity === "users")
      return Response.json(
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
          orderBy: { createdAt: "desc" },
        }),
      );
    if (entity === "bookings")
      return Response.json(
        await db.booking.findMany({
          include: {
            user: { select: { name: true, email: true } },
            room: {
              include: {
                floor: {
                  include: { building: { include: { project: true } } },
                },
              },
            },
          },
          orderBy: { createdAt: "desc" },
        }),
      );
    return Response.json(await delegate(entity).findMany());
  } catch (e) {
    return errorResponse(e);
  }
}
export async function POST(req: Request, { params }: Context) {
  try {
    sameOrigin(req);
    await requireAdmin();
    const { entity } = await params;
    const schema = entitySchemas[entity as Entity];
    if (!schema) throw new AppError("Unknown collection.", 404);
    const actor = await requireAdmin();
    const raw = await req.json();
    const options = mutationOptions.parse(raw);
    const data = schema.parse(raw);
    await validateRelations(entity, data);
    return Response.json(await saveAdminRecord(entity, data, actor, undefined, options), {
      status: 201,
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return Response.json(
        {
          error: "This record already exists. Choose a unique name or number.",
        },
        { status: 409 },
      );
    return errorResponse(e);
  }
}
export async function PATCH(req: Request, { params }: Context) {
  try {
    sameOrigin(req);
    await requireAdmin();
    const { entity } = await params;
    const raw = await req.json();
    const actor = await requireAdmin();
    const options = mutationOptions.parse(raw);
    const id = z.string().min(1).parse(raw.id);
    if (entity === "bookings") {
      const status = z.enum(["APPROVED", "REJECTED"]).parse(raw.status);
      return Response.json(await changeBooking(id, status, undefined, actor, options.changeReason));
    }
    const schema = entitySchemas[entity as Entity];
    if (!schema) throw new AppError("This collection cannot be edited.", 403);
    const data = schema.parse(raw);
    await validateRelations(entity, data);
    if (entity === "rooms") {
      return Response.json(
        await db.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM Room WHERE id = ${id} FOR UPDATE`;
          const active = await tx.booking.findUnique({
            where: { activeRoomId: id },
          });
          if (active)
            throw new AppError(
              "Process or cancel the active reservation before editing this room.",
              409,
            );
          const before = await tx.room.findUnique({ where: { id } });
          if (!rentalTermsValid({ ...before, ...data })) throw new AppError("ประกาศเช่าต้องระบุค่าเช่ารายเดือนมากกว่า 0");
          const after = await tx.room.update({
            where: { id },
            data: entitySchemas.rooms.parse(raw),
          });
          await audit(tx, actor, entity, id, "UPDATE", before, after, options.changeReason);
          return after;
        }),
      );
    }
    return Response.json(
      await saveAdminRecord(entity, data, actor, id, options),
    );
  } catch (e) {
    return errorResponse(e);
  }
}
export async function DELETE(req: Request, { params }: Context) {
  try {
    sameOrigin(req);
    await requireAdmin();
    const { entity } = await params;
    const actor = await requireAdmin();
    const raw = await req.json();
    const options = mutationOptions.parse(raw);
    const id = z
      .string()
      .min(1)
      .parse(raw.id);
    if (entity === "projects")
      return Response.json(
        await removeAdminRecord(entity, id, actor, options.changeReason),
      );
    if (entity === "buildings")
      return Response.json(
        await removeAdminRecord(entity, id, actor, options.changeReason),
      );
    if (entity === "rooms")
      return Response.json(
        await removeAdminRecord(entity, id, actor, options.changeReason),
      );
    if (!["floors", "room-types", "assets", "mappings"].includes(entity))
      throw new AppError("Deletion is not supported.", 403);
    if(entity==='assets'){const used=await db.asset.findUnique({where:{id},select:{_count:{select:{buildings:true,floors:true,roomTypes:true,floorPlans:true}}}});if(used&&Object.values(used._count).some(count=>count>0))throw new AppError('This asset is in use. Remove its model or floor-plan associations first.',409);}
    return Response.json(await removeAdminRecord(entity, id, actor, options.changeReason));
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2003")
      return Response.json(
        {
          error: "This record is still in use. Remove its associations first.",
        },
        { status: 409 },
      );
    return errorResponse(e);
  }
}
