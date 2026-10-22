import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { submissionSchema } from "@/lib/submissions";
import { errorResponse, limit, sameOrigin } from "@/lib/security";
import { propertyIdentity } from "@/lib/property-identity";
import { AppError } from "@/lib/security";
import { ownerEntitlement } from "@/lib/owner-subscriptions";
import { audit } from "@/lib/audit";

export async function GET() {
  try {
    const user = await requireUser();
    return Response.json(await db.condoSubmission.findMany({
      where: { ownerId: user.id },
      select: { id: true, projectName: true, addressLine: true, status: true, reviewNote: true, projectId: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }));
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const user = await requireUser();
    await limit(`submission:${user.id}`, 5, 86400000);
    const data = submissionSchema.parse(await request.json());
    const identity = propertyIdentity(data);
    const submission = await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM User WHERE id = ${user.id} FOR UPDATE`;
      const entitlement = await ownerEntitlement(user.id, tx);
      if (entitlement.used >= entitlement.limit) throw new AppError("คุณใช้จำนวนประกาศครบแพ็กเกจแล้ว กรุณาดูแพ็กเกจที่ /owner-plans", 403);
      if (await tx.project.findUnique({ where: { duplicateKey: identity.duplicateKey } })) throw new AppError("โครงการนี้มีอยู่ในระบบแล้ว กรุณาติดต่อผู้ดูแลเพื่อปรับปรุงข้อมูล",409);
      const { details, ...base } = data;
      const result = await tx.condoSubmission.create({ data: { ...base, ...identity, ...(details ? { details: JSON.parse(JSON.stringify({ ...details, publicContactFields: [] })) } : {}), ownerId: user.id } });
      await audit(tx, user, "submissions", result.id, "SUBMIT", null, result);
      return result;
    });
    return Response.json({ id: submission.id, status: submission.status }, { status: 201 });
  } catch (error) { return errorResponse(error); }
}
