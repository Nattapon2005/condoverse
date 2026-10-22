import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createBooking, changeBooking } from "@/lib/bookings";
import { errorResponse, sameOrigin } from "@/lib/security";
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const user = await requireUser();
    const data = z
      .object({
        roomId: z.string().min(1),
        phone: z.string().trim().min(7).max(30),
        notes: z.string().max(2000).optional(),
        transactionType: z.enum(["SALE", "RENT"]).default("SALE"),
      })
      .parse(await req.json());
    return Response.json(
      await createBooking(user.id, data.roomId, data.phone, data.notes, data.transactionType),
      { status: 201 },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
export async function PATCH(req: Request) {
  try {
    sameOrigin(req);
    const user = await requireUser();
    const { id } = z.object({ id: z.string().min(1) }).parse(await req.json());
    return Response.json(await changeBooking(id, "CANCELLED", user.id));
  } catch (e) {
    return errorResponse(e);
  }
}
