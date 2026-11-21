import { Prisma } from "@prisma/client";
import { db } from "./db";
import { AppError } from "./security";
import { audit, type Actor } from "./audit";
import { notifyUser } from "./notifications";
export function canReserve(room: {
  status: string;
  published: boolean;
  projectPublished: boolean;
  projectStatus: string;
  buildingStatus: string;
}) {
  return (
    room.status === "AVAILABLE" &&
    room.published &&
    room.projectPublished &&
    room.projectStatus === "ACTIVE" &&
    room.buildingStatus === "ACTIVE"
  );
}
export async function createBooking(
  userId: string,
  roomId: string,
  phone: string,
  notes?: string,
  transactionType: "SALE" | "RENT" = "SALE",
) {
  try {
    const created = await db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM Room WHERE id = ${roomId} FOR UPDATE`;
        const room = await tx.room.findUnique({
          where: { id: roomId },
          include: {
            floor: { include: { building: { include: { project: true } } } },
          },
        });
        if (
          !room ||
          !canReserve({
            ...room,
            projectPublished: room.floor.building.project.published,
            projectStatus: room.floor.building.project.status,
            buildingStatus: room.floor.building.status,
          })
        )
          throw new AppError(
            "This residence is no longer available for reservation.",
            409,
          );
        if (await tx.booking.findUnique({ where: { activeRoomId: roomId } }))
          throw new AppError(
            "A reservation is already in progress for this residence.",
            409,
          );
        if (room.listingType !== "BOTH" && room.listingType !== transactionType) throw new AppError("ประเภทการจองไม่ตรงกับประกาศนี้",409);
        if (transactionType === "RENT" && (!room.rentalPrice || Number(room.rentalPrice) <= 0)) throw new AppError("ยังไม่ระบุค่าเช่าสำหรับห้องนี้",409);
        const booking = await tx.booking.create({
          data: {
            userId,
            roomId,
            activeRoomId: roomId,
            price: transactionType === "RENT" ? room.rentalPrice! : room.price,
            transactionType,
            phone,
            notes,
          },
        });
        await tx.room.update({
          where: { id: roomId },
          data: { status: "RESERVED" },
        });
        const customer = await tx.user.findUniqueOrThrow({where:{id:userId},select:{id:true,name:true}});
        await audit(tx, customer, "bookings", booking.id, "CREATE", null, booking);
        await audit(tx, customer, "rooms", room.id, "RESERVE", {status:room.status}, {status:"RESERVED"});
        return { booking, roomNumber: room.roomNumber, projectName: room.floor.building.project.name };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    await notifyUser({
      userId,
      type: "BOOKING_CREATED",
      title: `ส่งคำขอจองห้อง ${created.roomNumber} สำเร็จ`,
      message: `ระบบได้รับคำขอจองห้อง ${created.roomNumber} โครงการ ${created.projectName} แล้ว คุณสามารถดูสัญญาและชำระเงินมัดจำได้ในหน้าการจอง`,
      link: `/bookings/${created.booking.id}/contract`,
      actionLabel: "ดูใบยืนยันการจอง",
    });
    return created.booking;
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2034"].includes(e.code)
    )
      throw new AppError(
        "Another reservation was just made. Please choose another residence.",
        409,
      );
    throw e;
  }
}
export async function changeBooking(
  id: string,
  status: "APPROVED" | "REJECTED" | "CANCELLED",
  userId?: string,
  actor?: Actor,
  reason?: string,
) {
  return db.$transaction(async (tx) => {
    const initial = await tx.booking.findUnique({ where: { id } });
    if (!initial) throw new AppError("Reservation not found.", 404);
    await tx.$queryRaw`SELECT id FROM Room WHERE id = ${initial.roomId} FOR UPDATE`;
    const booking = await tx.booking.findUniqueOrThrow({ where: { id } });
    if (userId && (booking.userId !== userId || status !== "CANCELLED"))
      throw new AppError("This reservation belongs to another account.", 403);
    if (booking.status !== "PENDING")
      throw new AppError("This reservation has already been processed.", 409);
    if (status !== "APPROVED") {
      await tx.room.updateMany({
        where: { id: booking.roomId, status: "RESERVED" },
        data: { status: "AVAILABLE" },
      });
    }
    const result = await tx.booking.update({
      where: { id },
      data: {
        status,
        activeRoomId: status === "APPROVED" ? booking.roomId : null,
      },
    });
    await audit(tx, actor || { id:userId, name:userId ? "Customer" : "System" }, "bookings", id, status, booking, result, reason);
    if (status !== "APPROVED") await audit(tx, actor || { id:userId,name:"System" }, "rooms", booking.roomId, "RELEASE", {status:"RESERVED"}, {status:"AVAILABLE"}, reason);
    return result;
  }).then(async (result) => {
    const titles: Record<string, string> = {
      APPROVED: "คำขอจองห้องได้รับการอนุมัติแล้ว",
      REJECTED: "คำขอจองห้องไม่ได้รับการอนุมัติ",
      CANCELLED: "ยกเลิกคำขอจองเรียบร้อยแล้ว",
    };
    const messages: Record<string, string> = {
      APPROVED: `คำขอจองของคุณได้รับการยืนยันแล้ว สามารถตรวจสอบเอกสารสัญญาและดำเนินการต่อได้${reason ? ` (หมายเหตุ: ${reason})` : ""}`,
      REJECTED: `ขออภัย คำขอจองของคุณไม่ผ่านการอนุมัติ${reason ? ` เหตุผล: ${reason}` : ""}`,
      CANCELLED: "คำขอจองของคุณถูกยกเลิกแล้ว และคืนสถานะห้องว่างเรียบร้อย",
    };
    await notifyUser({
      userId: result.userId,
      type: `BOOKING_${status}`,
      title: titles[status],
      message: messages[status],
      link: status === "APPROVED" ? `/bookings/${result.id}/contract` : "/bookings",
    });
    return result;
  });
}
