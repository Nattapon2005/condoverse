"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { ArrowRight, Check } from "lucide-react";
import { money } from "@/lib/format";
export default function BookingForm({
  roomId,
  phone,
  listingType = "SALE", price, rentalPrice,
}: {
  roomId: string;
  phone: string;
  listingType?: string;
  price?: string;
  rentalPrice?: string | null;
}) {
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<{ phone: string; notes: string; consent: boolean }>({
    defaultValues: { phone },
  });
  const [error, setError] = useState("");
  const [transactionType, setTransactionType] = useState(listingType === "RENT" ? "RENT" : "SALE");
  const router = useRouter();
  return (
    <form
      className="stack"
      onSubmit={handleSubmit(async (values) => {
        setError("");
        try {
          const r = await fetch("/api/bookings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              roomId,
              transactionType,
              phone: values.phone,
              notes: values.notes,
            }),
          });
          const d = await r.json();
          if (!r.ok) throw new Error(d.error);
          router.push(`/bookings?confirmed=${d.id}`);
          router.refresh();
        } catch (e) {
          setError(
            e instanceof Error
              ? e.message
              : "Could not reserve this residence.",
          );
        }
      })}
    >
      <div><label htmlFor="transaction-type">ประเภทการจอง</label><select id="transaction-type" value={transactionType} onChange={e=>setTransactionType(e.target.value)}>{listingType !== "RENT" && <option value="SALE">ซื้อ</option>}{listingType !== "SALE" && <option value="RENT">เช่า</option>}</select><p>{transactionType === "RENT" ? `${money(rentalPrice || 0)} / เดือน` : money(price || 0)}</p></div>
      <div>
        <label htmlFor="phone">Contact number</label>
        <input
          id="phone"
          autoComplete="tel"
          type="tel"
          required
          minLength={7}
          maxLength={30}
          {...register("phone", { required: true, minLength: 7 })}
        />
      </div>
      <div>
        <label htmlFor="notes">
          Anything you would like us to know?{" "}
          <span className="muted">(optional)</span>
        </label>
        <textarea
          id="notes"
          placeholder="A preferred time to contact you, or a question about your residence."
          {...register("notes", { maxLength: 2000 })}
        />
      </div>
      <label className="consent">
        <input
          type="checkbox"
          required
          {...register("consent", { required: true })}
        />
        <span>
          I understand this is a reservation request, subject to confirmation by
          the residence team. No payment will be collected.
        </span>
      </label>
      {error && (
        <div role="alert" className="error-box">
          {error}
        </div>
      )}
      <button className="btn warm" disabled={isSubmitting}>
        {isSubmitting
          ? "Securing your residence…"
          : "Confirm reservation request"}
        <ArrowRight size={18} />
      </button>
      <p className="fine-print row">
        <Check size={15} /> Your residence is held while the request is
        reviewed.
      </p>
    </form>
  );
}
