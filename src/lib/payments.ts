import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { AppError } from "./security";
import { OWNER_PRICES, subscriptionEnd, type OwnerCycle } from "./owner-plans";
import { audit } from "./audit";
import { notifyUser } from "./notifications";

export type PaymentPurpose = "BOOKING_DEPOSIT" | "OWNER_PLAN" | "LISTING_BOOST";
export type BoostDuration = "DAYS_7" | "DAYS_30";

export const BOOST_PRICES: Record<BoostDuration, { days: number; amount: number; label: string }> = {
  DAYS_7: { days: 7, amount: 490, label: "ดันประกาศเด่น 7 วัน" },
  DAYS_30: { days: 30, amount: 1490, label: "ดันประกาศเด่น 30 วัน" },
};

export const BOOKING_DEPOSIT_AMOUNTS = {
  SALE: 10000,
  RENT: 5000,
} as const;

export function bookingDepositAmount(transactionType: string) {
  return transactionType === "RENT" ? BOOKING_DEPOSIT_AMOUNTS.RENT : BOOKING_DEPOSIT_AMOUNTS.SALE;
}

export function generateReceiptNumber(now = new Date()) {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `RCP-${y}${m}${d}-${suffix}`;
}

export function isStripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export function verifyStripeSignature(payload: string, signatureHeader: string | null, secret: string) {
  if (!signatureHeader) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((part) => {
      const [k, v] = part.split("=");
      return [k?.trim(), v?.trim()];
    }),
  );
  const timestamp = parts.t;
  const sig = parts.v1;
  if (!timestamp || !sig) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function createCheckout(params: {
  userId: string;
  purpose: PaymentPurpose;
  referenceId?: string;
  cycle?: OwnerCycle;
  boostDuration?: BoostDuration;
  baseUrl: string;
}) {
  const { userId, purpose, baseUrl } = params;
  let amount = 0;
  let referenceId = params.referenceId || "";
  let description = "";
  let metadata: Record<string, string | number> = {};

  if (purpose === "OWNER_PLAN") {
    const cycle = params.cycle;
    if (cycle !== "MONTHLY" && cycle !== "YEARLY") {
      throw new AppError("กรุณาเลือกรอบแพ็กเกจ (รายเดือนหรือรายปี)", 400);
    }
    amount = OWNER_PRICES[cycle];
    description = `CondoVerse Pro (${cycle === "YEARLY" ? "รายปี" : "รายเดือน"})`;
    // Create or reuse pending subscription
    const sub = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM User WHERE id = ${userId} FOR UPDATE`;
      const existing = await tx.ownerSubscription.findFirst({
        where: { userId, status: "PENDING", cycle },
        orderBy: { createdAt: "desc" },
      });
      if (existing) return existing;
      return tx.ownerSubscription.create({
        data: { userId, cycle, amount },
      });
    });
    referenceId = sub.id;
    metadata = { cycle, description };
  } else if (purpose === "BOOKING_DEPOSIT") {
    if (!referenceId) throw new AppError("ไม่พบรหัสการจอง", 400);
    const booking = await db.booking.findUnique({
      where: { id: referenceId },
      include: { room: { include: { floor: { include: { building: { include: { project: true } } } } } } },
    });
    if (!booking || booking.userId !== userId) throw new AppError("ไม่พบรายการจองของคุณ", 404);
    if (booking.status === "CANCELLED" || booking.status === "REJECTED") {
      throw new AppError("ไม่สามารถชำระเงินสำหรับคำขอจองที่ถูกยกเลิกหรือปฏิเสธแล้ว", 409);
    }
    if (booking.paymentStatus === "PAID") {
      throw new AppError("รายการจองนี้ชำระเงินมัดจำเรียบร้อยแล้ว", 409);
    }
    amount = bookingDepositAmount(booking.transactionType);
    description = `เงินมัดจำจองห้อง ${booking.room.roomNumber} · ${booking.room.floor.building.project.name}`;
    metadata = {
      bookingId: booking.id,
      transactionType: booking.transactionType,
      roomNumber: booking.room.roomNumber,
      projectName: booking.room.floor.building.project.name,
      description,
    };
  } else if (purpose === "LISTING_BOOST") {
    if (!referenceId) throw new AppError("ไม่พบรหัสโครงการ", 400);
    const duration = params.boostDuration || "DAYS_7";
    const plan = BOOST_PRICES[duration];
    if (!plan) throw new AppError("เลือกระยะเวลาดันประกาศไม่ถูกต้อง", 400);
    const submission = await db.condoSubmission.findFirst({
      where: { ownerId: userId, projectId: referenceId, status: "APPROVED" },
      include: { project: true },
    });
    const user = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
    const project = submission?.project || (user?.role === "ADMIN" ? await db.project.findUnique({ where: { id: referenceId } }) : null);
    if (!project) throw new AppError("ไม่พบโครงการของคุณที่สามารถดันประกาศได้", 404);
    amount = plan.amount;
    description = `${plan.label} · ${project.name}`;
    metadata = { projectId: project.id, projectName: project.name, duration, days: plan.days, description };
  }

  const provider = isStripeConfigured() ? "STRIPE" : "SANDBOX";
  const payment = await db.payment.create({
    data: {
      userId,
      purpose,
      referenceId,
      provider,
      amount,
      currency: "THB",
      status: "PENDING",
      metadata: metadata as Prisma.InputJsonValue,
    },
  });

  if (provider === "STRIPE") {
    const stripeKey = process.env.STRIPE_SECRET_KEY!.trim();
    const form = new URLSearchParams();
    form.set("mode", "payment");
    form.set("success_url", `${baseUrl}/checkout/${payment.id}?stripe=success`);
    form.set("cancel_url", `${baseUrl}/checkout/${payment.id}?stripe=cancelled`);
    form.set("client_reference_id", payment.id);
    form.set("metadata[paymentId]", payment.id);
    form.set("line_items[0][quantity]", "1");
    form.set("line_items[0][price_data][currency]", "thb");
    form.set("line_items[0][price_data][unit_amount]", String(amount * 100));
    form.set("line_items[0][price_data][product_data][name]", description);

    const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    });
    if (!stripeRes.ok) {
      throw new AppError("ไม่สามารถเชื่อมต่อ Stripe Checkout ได้ในขณะนี้", 502);
    }
    const session = (await stripeRes.json()) as { id: string; url?: string };
    await db.payment.update({ where: { id: payment.id }, data: { providerRef: session.id } });
    return { paymentId: payment.id, checkoutUrl: session.url || `/checkout/${payment.id}`, provider };
  }

  return { paymentId: payment.id, checkoutUrl: `/checkout/${payment.id}`, provider };
}

export async function completePayment(
  paymentId: string,
  options: { actorUserId?: string; method?: string; providerRef?: string } = {},
) {
  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM Payment WHERE id = ${paymentId} FOR UPDATE`;
    const payment = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw new AppError("ไม่พบรายการชำระเงิน", 404);
    if (options.actorUserId && payment.userId !== options.actorUserId) {
      throw new AppError("รายการชำระเงินนี้ไม่ใช่ของบัญชีคุณ", 403);
    }
    if (payment.status === "PAID") return { payment, alreadyPaid: true };
    if (payment.status !== "PENDING") {
      throw new AppError("รายการชำระเงินนี้ไม่สามารถยืนยันได้แล้ว", 409);
    }

    const now = new Date();
    const receiptNumber = generateReceiptNumber(now);
    const meta = (payment.metadata && typeof payment.metadata === "object" ? payment.metadata : {}) as Record<string, unknown>;
    const updatedPayment = await tx.payment.update({
      where: { id: paymentId },
      data: {
        status: "PAID",
        paidAt: now,
        receiptNumber,
        providerRef: options.providerRef || payment.providerRef || `SBX-${randomBytes(5).toString("hex").toUpperCase()}`,
        metadata: { ...meta, method: options.method || "CARD" } as Prisma.InputJsonValue,
      },
    });

    const user = await tx.user.findUniqueOrThrow({ where: { id: payment.userId }, select: { id: true, name: true } });
    await audit(tx, user, "payments", payment.id, "PAY", payment, updatedPayment);

    if (payment.purpose === "OWNER_PLAN") {
      await tx.$queryRaw`SELECT id FROM User WHERE id = ${payment.userId} FOR UPDATE`;
      const sub = await tx.ownerSubscription.findUnique({ where: { id: payment.referenceId } });
      if (sub && sub.status === "PENDING" && (sub.cycle === "MONTHLY" || sub.cycle === "YEARLY")) {
        const active = await tx.ownerSubscription.findFirst({
          where: { userId: payment.userId, status: "ACTIVE", endsAt: { gt: now } },
          orderBy: { endsAt: "desc" },
        });
        const endsAt = subscriptionEnd(active?.endsAt || now, sub.cycle);
        await tx.ownerSubscription.updateMany({
          where: { userId: payment.userId, status: "ACTIVE" },
          data: { status: "SUPERSEDED" },
        });
        const activated = await tx.ownerSubscription.update({
          where: { id: sub.id },
          data: {
            status: "ACTIVE",
            startsAt: now,
            endsAt,
            reviewedAt: now,
            reviewNote: `เปิดสิทธิ์อัตโนมัติหลังชำระเงิน (${receiptNumber})`,
          },
        });
        await audit(tx, user, "owner-subscriptions", sub.id, "ACTIVATE_BY_PAYMENT", sub, activated, receiptNumber);
      }
    } else if (payment.purpose === "BOOKING_DEPOSIT") {
      const booking = await tx.booking.findUnique({ where: { id: payment.referenceId } });
      if (booking) {
        const updatedBooking = await tx.booking.update({
          where: { id: booking.id },
          data: { paymentStatus: "PAID", depositAmount: payment.amount },
        });
        await audit(tx, user, "bookings", booking.id, "PAY_DEPOSIT", booking, updatedBooking, receiptNumber);
      }
    } else if (payment.purpose === "LISTING_BOOST") {
      const days = typeof meta.days === "number" ? meta.days : 7;
      const project = await tx.project.findUnique({ where: { id: payment.referenceId } });
      if (project) {
        const baseDate = project.boostedUntil && project.boostedUntil > now ? project.boostedUntil : now;
        const boostedUntil = new Date(baseDate.getTime() + days * 24 * 3600 * 1000);
        const updatedProject = await tx.project.update({
          where: { id: project.id },
          data: { boostedUntil },
        });
        await audit(tx, user, "projects", project.id, "BOOST", { boostedUntil: project.boostedUntil }, { boostedUntil: updatedProject.boostedUntil }, receiptNumber);
      }
    }

    return { payment: updatedPayment, alreadyPaid: false };
  });

  if (!result.alreadyPaid) {
    const p = result.payment;
    const link =
      p.purpose === "BOOKING_DEPOSIT"
        ? `/bookings/${p.referenceId}/contract`
        : p.purpose === "OWNER_PLAN"
          ? "/owner-plans"
          : "/owner-analytics";
    await notifyUser({
      userId: p.userId,
      type: "PAYMENT_SUCCEEDED",
      title: `ชำระเงินสำเร็จ (${p.receiptNumber})`,
      message: `ระบบได้รับยอดชำระ ฿${p.amount.toLocaleString()} เรียบร้อยแล้ว และดำเนินการเปิดสิทธิ์ให้คุณทันที`,
      link,
      actionLabel: "ดูรายการของคุณ",
    });
  }

  return result.payment;
}

