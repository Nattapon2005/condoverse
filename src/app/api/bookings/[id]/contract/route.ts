import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AppError, errorResponse, sameOrigin } from "@/lib/security";
import { generateContractNumber } from "@/lib/contracts";
import { audit } from "@/lib/audit";
import { notifyUser } from "@/lib/notifications";

type Context = { params: Promise<{ id: string }> };

const schema = z.object({
  signerName: z.string().trim().min(2, "กรุณาระบุชื่อ-นามสกุลผู้ลงนาม").max(120),
  accepted: z.literal(true, { error: "กรุณายอมรับเงื่อนไขก่อนลงนาม" }),
});

export async function POST(request: Request, { params }: Context) {
  try {
    sameOrigin(request);
    const user = await requireUser();
    const { id } = await params;
    const { signerName } = schema.parse(await request.json());

    const updated = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM Booking WHERE id = ${id} FOR UPDATE`;
      const booking = await tx.booking.findUnique({ where: { id } });
      if (!booking || (booking.userId !== user.id && user.role !== "ADMIN")) {
        throw new AppError("ไม่พบรายการจองนี้", 404);
      }
      if (booking.status === "CANCELLED" || booking.status === "REJECTED") {
        throw new AppError("ไม่สามารถลงนามเอกสารสำหรับคำขอจองที่ยกเลิกหรือปฏิเสธแล้ว", 409);
      }
      if (booking.contractSignedAt) {
        throw new AppError("เอกสารฉบับนี้ได้รับการลงนามแล้ว", 409);
      }
      const now = new Date();
      const contractNumber = booking.contractNumber || generateContractNumber(now);
      const after = await tx.booking.update({
        where: { id },
        data: {
          contractNumber,
          contractSignerName: signerName,
          contractSignedAt: now,
        },
      });
      await audit(tx, user, "bookings", id, "SIGN_CONTRACT", booking, after);
      return after;
    });

    await notifyUser({
      userId: updated.userId,
      type: "SYSTEM",
      title: `ลงนามใบยืนยันการจองเลขที่ ${updated.contractNumber} สำเร็จ`,
      message: `คุณ ${signerName} ได้ลงนามอิเล็กทรอนิกส์ยืนยันข้อตกลงการจองเรียบร้อยแล้ว สามารถเปิดพิมพ์หรือบันทึกเป็น PDF ได้ตลอดเวลา`,
      link: `/bookings/${updated.id}/contract`,
      actionLabel: "เปิดเอกสารสัญญา",
    });

    return Response.json({
      id: updated.id,
      contractNumber: updated.contractNumber,
      contractSignerName: updated.contractSignerName,
      contractSignedAt: updated.contractSignedAt,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

