import { hash } from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { AppError, errorResponse, limit, sameOrigin } from "@/lib/security";
import { hashResetToken, isResetTokenUsable } from "@/lib/password-reset";
import { audit } from "@/lib/audit";
import { notifyUser } from "@/lib/notifications";

const schema = z.object({
  token: z.string().trim().min(16).max(200),
  password: z.string().min(10, "รหัสผ่านต้องมีอย่างน้อย 10 ตัวอักษร").max(72),
});

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const { token, password } = schema.parse(await request.json());
    const tokenHash = hashResetToken(token);
    await limit(`reset-password:${tokenHash.slice(0, 16)}`, 10, 900000);

    const passwordHash = await hash(password, 12);
    const userId = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM PasswordResetToken WHERE tokenHash = ${tokenHash} FOR UPDATE`;
      const record = await tx.passwordResetToken.findUnique({ where: { tokenHash } });
      if (!isResetTokenUsable(record)) {
        throw new AppError("ลิงก์รีเซ็ตรหัสผ่านไม่ถูกต้องหรือหมดอายุแล้ว กรุณาขอลิงก์ใหม่อีกครั้ง", 400);
      }
      const now = new Date();
      await tx.passwordResetToken.update({ where: { id: record!.id }, data: { usedAt: now } });
      await tx.user.update({ where: { id: record!.userId }, data: { passwordHash } });
      const user = await tx.user.findUniqueOrThrow({ where: { id: record!.userId }, select: { id: true, name: true } });
      await audit(tx, user, "users", user.id, "PASSWORD_RESET", null, { resetAt: now.toISOString() });
      return user.id;
    });

    await notifyUser({
      userId,
      type: "SYSTEM",
      title: "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว",
      message: "รหัสผ่านบัญชี CondoVerse ของคุณได้รับการอัปเดตเรียบร้อยแล้ว หากคุณไม่ได้เป็นผู้ดำเนินการ กรุณาติดต่อผู้ดูแลทันที",
      link: "/profile",
    });

    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

