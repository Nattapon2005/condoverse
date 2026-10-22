import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "./db";
import { delegate } from "./admin";
import { audit, type Actor } from "./audit";
import { propertyIdentity, type PropertyAddress } from "./property-identity";
import { AppError } from "./security";
import { rentalTermsValid } from "./property-details";
export const mutationOptions = z.object({ changeReason: z.string().trim().max(2000).optional(), verifyNow: z.boolean().optional() });
export async function saveAdminRecord(entity: string, data: Record<string, unknown>, actor: Actor, id?: string, options: z.infer<typeof mutationOptions> = {}) {
  return db.$transaction(async tx => {
    const model = delegate(entity, tx);
    const before = id ? await model.findUnique({ where: { id } }) : null;
    if (id && !before) throw new AppError("Record not found.", 404);
    if (["projects","rooms"].includes(entity) && !rentalTermsValid({ ...before, ...data })) throw new AppError("ประกาศเช่าต้องระบุค่าเช่ารายเดือนมากกว่า 0");
    if (entity === "projects") {
      Object.assign(data, propertyIdentity(data as PropertyAddress));
      const duplicate = await tx.project.findFirst({ where: { duplicateKey: String(data.duplicateKey), ...(id ? { id: { not: id } } : {}) }, select: { id: true, name: true } });
      if (duplicate) throw new AppError(`โครงการชื่อเดียวกันในพื้นที่นี้มีอยู่แล้ว: ${duplicate.name} กรุณาแก้ไขรายการเดิม`, 409);
      data.lastVerifiedAt = options.verifyNow ? new Date() : null;
      data.lastVerifiedBy = options.verifyNow ? actor.id : null;
    }
    const after = (id ? await model.update({ where: { id }, data }) : await model.create({ data })) as { id: string };
    await audit(tx, actor, entity, after.id, id ? "UPDATE" : "CREATE", before, after, options.changeReason);
    return after;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
export async function removeAdminRecord(entity: string, id: string, actor: Actor, reason?: string) {
  return db.$transaction(async tx => {
    const model = delegate(entity, tx);
    const before = await model.findUnique({ where: { id } });
    if (!before) throw new AppError("Record not found.",404);
    const data = entity === "projects" ? { published: false, status: "ARCHIVED", lastVerifiedAt: null, lastVerifiedBy: null } : entity === "buildings" ? { status: "ARCHIVED" } : entity === "rooms" ? { published: false } : null;
    const result = data ? await model.update({ where: { id }, data }) : await model.delete({ where: { id } });
    await audit(tx, actor, entity, id, data ? "ARCHIVE" : "DELETE", before, data ? result : null, reason);
    return result;
  });
}
