import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AppError, errorResponse, limit, sameOrigin } from "@/lib/security";
import { OWNER_PRICES } from "@/lib/owner-plans";
import { audit } from "@/lib/audit";
import { ownerEntitlement } from "@/lib/owner-subscriptions";

export async function GET() {
  try {
    const user = await requireUser();
    const entitlement = await ownerEntitlement(user.id);
    return Response.json(entitlement, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const user = await requireUser();
    await limit(`owner-plan:${user.id}`, 10, 3600000);
    const { cycle } = z.object({ cycle: z.enum(["MONTHLY", "YEARLY"]) }).parse(await request.json());
    const result = await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM User WHERE id = ${user.id} FOR UPDATE`;
      if (await tx.ownerSubscription.findFirst({ where: { userId: user.id, status: "PENDING" } })) throw new AppError("คุณมีคำขอที่รอตรวจสอบอยู่แล้ว", 409);
      const result = await tx.ownerSubscription.create({ data: { userId: user.id, cycle, amount: OWNER_PRICES[cycle] } });
      await audit(tx, user, "owner-subscriptions", result.id, "REQUEST", null, result);
      return result;
    });
    return Response.json({ id: result.id }, { status: 201 });
  } catch (error) { return errorResponse(error); }
}
export async function PATCH(request: Request) {
  try {
    sameOrigin(request);
    const user = await requireUser();
    const { id } = z.object({ id: z.string().min(1).max(191) }).parse(await request.json());
    await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM User WHERE id = ${user.id} FOR UPDATE`;
      const before = await tx.ownerSubscription.findFirst({ where: { id, userId: user.id, status: "PENDING" } });
      if (!before) throw new AppError("ไม่พบคำขอที่ยกเลิกได้", 409);
      const after = await tx.ownerSubscription.update({ where: { id }, data: { status: "CANCELLED" } });
      await audit(tx, user, "owner-subscriptions", id, "CANCEL", before, after);
    });
    return Response.json({ ok: true });
  } catch (error) { return errorResponse(error); }
}
