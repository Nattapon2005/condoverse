import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { errorResponse, sameOrigin } from "@/lib/security";

export async function GET() {
  try {
    const user = await requireUser();
    const [items, unreadCount] = await Promise.all([
      db.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      db.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);
    return Response.json(
      { items, unreadCount },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    sameOrigin(request);
    const user = await requireUser();
    const body = z
      .object({
        id: z.string().min(1).max(191).optional(),
        all: z.boolean().optional(),
      })
      .parse(await request.json());

    const now = new Date();
    if (body.all) {
      await db.notification.updateMany({
        where: { userId: user.id, readAt: null },
        data: { readAt: now },
      });
    } else if (body.id) {
      await db.notification.updateMany({
        where: { id: body.id, userId: user.id, readAt: null },
        data: { readAt: now },
      });
    }
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

