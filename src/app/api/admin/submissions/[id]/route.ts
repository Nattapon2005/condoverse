import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { fullAddress } from "@/lib/submissions";
import { AppError, errorResponse, sameOrigin } from "@/lib/security";
import { propertyIdentity } from "@/lib/property-identity";
import { projectDetailsSchema } from "@/lib/property-details";
import { audit } from "@/lib/audit";
import { notifyUser } from "@/lib/notifications";

type Context = { params: Promise<{ id: string }> };
const reviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().max(2000).optional(),
}).refine(value => value.decision !== "REJECTED" || Boolean(value.reviewNote?.trim()), { message: "กรุณาระบุเหตุผลที่ปฏิเสธ", path: ["reviewNote"] });

export async function PATCH(request: Request, { params }: Context) {
  try {
    sameOrigin(request);
    const admin = await requireAdmin();
    const { id } = await params;
    z.string().min(1).max(191).parse(id);
    const { decision, reviewNote } = reviewSchema.parse(await request.json());
    const result = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM CondoSubmission WHERE id = ${id} FOR UPDATE`;
      const submission = await tx.condoSubmission.findUnique({ where: { id } });
      if (!submission) throw new AppError("Submission not found.", 404);
      if (submission.status !== "PENDING") throw new AppError("This submission has already been reviewed.", 409);
      if (decision === "REJECTED") {
        const result = await tx.condoSubmission.update({
          where: { id },
          data: { status: "REJECTED", duplicateKey: null, reviewNote: reviewNote || null, reviewerId: admin.id, reviewedAt: new Date() },
        });
        await audit(tx, admin, "submissions", id, "REJECT", submission, result, reviewNote);
        return result;
      }
      if (submission.latitude === null || submission.longitude === null)
        throw new AppError("Confirm the property coordinates before approval.", 409);
      const address = fullAddress(submission);
      if (address.length > 190) throw new AppError("The combined address is too long for a project. Ask the submitter to shorten it.", 409);
      const project = await tx.project.create({
        data: {
          ...projectDetailsSchema.parse(submission.details || {}),
          ...propertyIdentity(submission),
          name: submission.projectName,
          slug: `condo-${submission.id}`,
          description: submission.description,
          address,
          subdistrict: submission.subdistrict,
          postalCode: submission.postalCode,
          contactName: submission.contactName,
          contactPhone: submission.contactPhone,
          district: submission.district,
          province: submission.province,
          country: submission.country,
          latitude: submission.latitude,
          longitude: submission.longitude,
          startingPrice: submission.startingPrice,
          coverImage: "/images/residence.jpg",
          published: false,
          status: "ACTIVE",
        },
      });
      await audit(tx, admin, "projects", project.id, "CREATE_FROM_SUBMISSION", null, project, reviewNote);
      const result = await tx.condoSubmission.update({
        where: { id },
        data: { status: "APPROVED", reviewNote: reviewNote || null, reviewerId: admin.id, reviewedAt: new Date(), projectId: project.id },
      });
      await audit(tx, admin, "submissions", id, "APPROVE", submission, result, reviewNote);
      return result;
    });
    await notifyUser({
      userId: result.ownerId,
      type: result.status === "APPROVED" ? "SUBMISSION_APPROVED" : "SUBMISSION_REJECTED",
      title: result.status === "APPROVED" ? `ประกาศ "${result.projectName}" ได้รับการอนุมัติแล้ว` : `ประกาศ "${result.projectName}" ไม่ผ่านการอนุมัติ`,
      message: result.status === "APPROVED"
        ? `ทีมงานอนุมัติประกาศของคุณเป็นโครงการฉบับร่างแล้ว${reviewNote ? ` (${reviewNote})` : ""}`
        : `ประกาศของคุณยังไม่ผ่านการตรวจสอบ${reviewNote ? ` เหตุผล: ${reviewNote}` : ""}`,
      link: result.status === "APPROVED" ? "/owner-analytics" : "/dashboard/submissions",
    });
    return Response.json({ id: result.id, status: result.status, projectId: result.projectId });
  } catch (error) { return errorResponse(error); }
}
