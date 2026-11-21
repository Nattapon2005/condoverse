import { notFound, redirect } from "next/navigation";
import { Header, Footer } from "@/components/Header";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import CheckoutClient from "@/components/account/CheckoutClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "ชำระเงิน | CondoVerse" };

export default async function CheckoutPage({ params }: { params: Promise<{ paymentId: string }> }) {
  const user = await currentUser();
  const { paymentId } = await params;
  if (!user) redirect(`/login?callbackUrl=${encodeURIComponent(`/checkout/${paymentId}`)}`);

  const payment = await db.payment.findUnique({ where: { id: paymentId } });
  if (!payment || (payment.userId !== user.id && user.role !== "ADMIN")) notFound();

  const meta = (payment.metadata && typeof payment.metadata === "object" ? payment.metadata : {}) as Record<string, unknown>;
  const description = typeof meta.description === "string" ? meta.description : `รายการชำระเงิน (${payment.purpose})`;
  const returnHref =
    payment.purpose === "BOOKING_DEPOSIT"
      ? `/bookings/${payment.referenceId}/contract`
      : payment.purpose === "OWNER_PLAN"
        ? "/owner-plans"
        : "/owner-analytics";
  const returnLabel =
    payment.purpose === "BOOKING_DEPOSIT"
      ? "ไปที่ใบยืนยันการจองและสัญญา"
      : payment.purpose === "OWNER_PLAN"
        ? "กลับไปหน้าแพ็กเกจของฉัน"
        : "กลับไปหน้าสถิติและประกาศของฉัน";

  return (
    <>
      <Header />
      <main className="shell page-section">
        <CheckoutClient
          paymentId={payment.id}
          amount={payment.amount}
          description={description}
          status={payment.status}
          receiptNumber={payment.receiptNumber}
          paidAt={payment.paidAt ? payment.paidAt.toISOString() : null}
          provider={payment.provider}
          returnHref={returnHref}
          returnLabel={returnLabel}
        />
      </main>
      <Footer />
    </>
  );
}

