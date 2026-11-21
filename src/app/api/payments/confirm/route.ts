import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { AppError, errorResponse, sameOrigin } from "@/lib/security";
import { completePayment, isStripeConfigured } from "@/lib/payments";
import { db } from "@/lib/db";

const schema = z.object({
  paymentId: z.string().min(1).max(191),
  method: z.enum(["CARD", "PROMPTPAY"]).default("CARD"),
});

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const user = await requireUser();
    const { paymentId, method } = schema.parse(await request.json());
    const payment = await db.payment.findUnique({ where: { id: paymentId } });
    if (!payment || payment.userId !== user.id) {
      throw new AppError("ไม่พบรายการชำระเงินของคุณ", 404);
    }
    if (payment.provider === "STRIPE" && isStripeConfigured()) {
      throw new AppError("รายการนี้ต้องยืนยันผ่าน Stripe Webhook เท่านั้น", 403);
    }
    const completed = await completePayment(paymentId, {
      actorUserId: user.id,
      method,
    });
    return Response.json({
      id: completed.id,
      status: completed.status,
      receiptNumber: completed.receiptNumber,
      paidAt: completed.paidAt,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

