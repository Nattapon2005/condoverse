import { z } from "zod";
import { db } from "@/lib/db";
import { errorResponse, limit, sameOrigin } from "@/lib/security";
import { createResetToken } from "@/lib/password-reset";
import { isRealEmailConfigured, sendEmail } from "@/lib/email";

const schema = z.object({
  email: z.email().max(190).transform((v) => v.toLowerCase()),
});

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const { email } = schema.parse(await request.json());
    await limit(`forgot-password:${email}`, 5, 900000);

    const user = await db.user.findUnique({ where: { email }, select: { id: true, name: true, email: true } });
    let sandboxResetUrl: string | undefined;

    if (user) {
      const { rawToken, tokenHash, expiresAt } = createResetToken();
      await db.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt },
      });
      const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || new URL(request.url).origin).replace(/\/$/, "");
      const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

      await sendEmail({
        to: user.email,
        subject: "รีเซ็ตรหัสผ่านบัญชี CondoVerse ของคุณ",
        heading: "คำขอตั้งรหัสผ่านใหม่",
        body: `สวัสดีคุณ ${user.name}\nเราได้รับคำขอตั้งรหัสผ่านใหม่สำหรับบัญชีของคุณ ลิงก์นี้จะหมดอายุภายใน 30 นาที\nหากคุณไม่ได้เป็นผู้ส่งคำขอนี้ สามารถละเว้นอีเมลฉบับนี้ได้ทันที`,
        actionLabel: "ตั้งรหัสผ่านใหม่",
        actionUrl: resetUrl,
        footnote: "เพื่อความปลอดภัย ลิงก์นี้ใช้ได้เพียงครั้งเดียวเท่านั้น",
      });

      if (!isRealEmailConfigured() && process.env.NODE_ENV !== "production") {
        sandboxResetUrl = `/reset-password?token=${encodeURIComponent(rawToken)}`;
      }
    }

    return Response.json({
      ok: true,
      message: "หากอีเมลนี้มีอยู่ในระบบ เราได้ส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ให้เรียบร้อยแล้ว",
      ...(sandboxResetUrl ? { sandboxResetUrl } : {}),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

