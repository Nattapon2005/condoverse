import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { errorResponse, limit, sameOrigin } from "@/lib/security";
import { createCheckout } from "@/lib/payments";

const schema = z.object({
  purpose: z.enum(["BOOKING_DEPOSIT", "OWNER_PLAN", "LISTING_BOOST"]),
  referenceId: z.string().min(1).max(191).optional(),
  cycle: z.enum(["MONTHLY", "YEARLY"]).optional(),
  boostDuration: z.enum(["DAYS_7", "DAYS_30"]).optional(),
});

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const user = await requireUser();
    await limit(`checkout:${user.id}`, 15, 600000);
    const data = schema.parse(await request.json());
    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || new URL(request.url).origin).replace(/\/$/, "");
    const session = await createCheckout({
      userId: user.id,
      purpose: data.purpose,
      referenceId: data.referenceId,
      cycle: data.cycle,
      boostDuration: data.boostDuration,
      baseUrl,
    });
    return Response.json(session, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

