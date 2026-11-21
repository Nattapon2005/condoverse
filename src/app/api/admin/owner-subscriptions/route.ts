import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { AppError, errorResponse, sameOrigin } from "@/lib/security";
import { subscriptionEnd } from "@/lib/owner-plans";
import { audit } from "@/lib/audit";
import { notifyUser } from "@/lib/notifications";
export async function PATCH(request: Request) {
  try {
    sameOrigin(request);
    const admin = await requireAdmin();
    const { id, decision, note } = z.object({ id: z.string().min(1).max(191), decision: z.enum(["APPROVE", "REJECT", "REVOKE"]), note: z.string().trim().min(3).max(1000) }).parse(await request.json());
    const target = await db.ownerSubscription.findUnique({ where: { id }, select: { userId: true } });
    if (!target) throw new AppError("ไม่พบคำขอ", 404);
    await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM User WHERE id = ${target.userId} FOR UPDATE`;
      const before = await tx.ownerSubscription.findUniqueOrThrow({ where: { id } });
      if ((decision === "REVOKE" && before.status !== "ACTIVE") || (decision !== "REVOKE" && before.status !== "PENDING")) throw new AppError("สถานะคำขอนี้เปลี่ยนแล้ว กรุณาโหลดหน้าใหม่", 409);
      const now = new Date();
      let startsAt = before.startsAt, endsAt = before.endsAt;
      if (decision === "APPROVE") {
        if (before.cycle !== "MONTHLY" && before.cycle !== "YEARLY") throw new AppError("รอบแพ็กเกจไม่ถูกต้อง", 409);
        const active = await tx.ownerSubscription.findFirst({ where: { userId: before.userId, status: "ACTIVE", endsAt: { gt: now } }, orderBy: { endsAt: "desc" } });
        startsAt = now;
        endsAt = subscriptionEnd(active?.endsAt || now, before.cycle);
        await tx.ownerSubscription.updateMany({ where: { userId: before.userId, status: "ACTIVE" }, data: { status: "SUPERSEDED" } });
      }
      const after = await tx.ownerSubscription.update({
        where: { id }, data: {
          status: decision === "APPROVE" ? "ACTIVE" : decision === "REJECT" ? "REJECTED" : "REVOKED",
          startsAt, endsAt, reviewedById: admin.id, reviewNote: note, reviewedAt: now,
        }
      });
      await audit(tx, admin, "owner-subscriptions", id, decision, before, after, note);
    });
    await notifyUser({
      userId: target.userId,
      type: decision === "APPROVE" ? "SUBSCRIPTION_ACTIVATED" : "SUBSCRIPTION_REJECTED",
      title: decision === "APPROVE" ? "เปิดสิทธิ์แพ็กเกจ Pro เรียบร้อยแล้ว" : decision === "REJECT" ? "คำขอแพ็กเกจ Pro ไม่ได้รับการอนุมัติ" : "สิทธิ์แพ็กเกจ Pro ถูกระงับ",
      message: decision === "APPROVE"
        ? `ทีมงานอนุมัติแพ็กเกจ Pro ให้คุณแล้ว สามารถลงประกาศได้สูงสุด 10 รายการ (${note})`
        : `ผลการพิจารณาแพ็กเกจของคุณ: ${note}`,
      link: "/owner-plans",
    });
    return Response.json({ ok: true });
  } catch (error) { return errorResponse(error); }
}
