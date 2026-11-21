import { AppError, errorResponse } from "@/lib/security";
import { completePayment, verifyStripeSignature } from "@/lib/payments";

export async function POST(request: Request) {
  try {
    const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!secret) throw new AppError("Stripe webhook is not configured.", 503);

    const payload = await request.text();
    const signature = request.headers.get("stripe-signature");
    if (!verifyStripeSignature(payload, signature, secret)) {
      throw new AppError("Invalid webhook signature.", 400);
    }

    const event = JSON.parse(payload) as {
      type?: string;
      data?: { object?: { id?: string; client_reference_id?: string; metadata?: { paymentId?: string } } };
    };

    if (event.type === "checkout.session.completed") {
      const session = event.data?.object;
      const paymentId = session?.metadata?.paymentId || session?.client_reference_id;
      if (paymentId) {
        await completePayment(paymentId, {
          method: "STRIPE",
          providerRef: session?.id,
        });
      }
    }

    return Response.json({ received: true });
  } catch (error) {
    return errorResponse(error);
  }
}

