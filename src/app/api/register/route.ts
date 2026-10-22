import { hash } from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { credentialsSchema } from "@/lib/auth";
import { AppError, errorResponse, limit, sameOrigin } from "@/lib/security";
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const data = credentialsSchema
      .extend({ name: z.string().trim().min(2).max(100) })
      .parse(await req.json());
    await limit(`register:${data.email}`, 3);
    if (await db.user.findUnique({ where: { email: data.email } }))
      throw new AppError("An account with this email already exists.", 409);
    await db.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash: await hash(data.password, 12),
        role: "USER",
      },
    });
    return Response.json({ ok: true }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
