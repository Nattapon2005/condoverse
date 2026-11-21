"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, LoaderCircle } from "lucide-react";

export default function CheckoutTriggerButton({
  purpose,
  referenceId,
  cycle,
  boostDuration,
  label,
  className = "btn",
}: {
  purpose: "BOOKING_DEPOSIT" | "OWNER_PLAN" | "LISTING_BOOST";
  referenceId?: string;
  cycle?: "MONTHLY" | "YEARLY";
  boostDuration?: "DAYS_7" | "DAYS_30";
  label: string;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function startCheckout() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose, referenceId, cycle, boostDuration }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ไม่สามารถเริ่มการชำระเงินได้");
      if (data.checkoutUrl?.startsWith("http")) {
        window.location.href = data.checkoutUrl;
      } else {
        router.push(data.checkoutUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "ไม่สามารถเริ่มการชำระเงินได้");
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "inline-flex", flexDirection: "column", gap: "6px" }}>
      <button type="button" className={className} disabled={busy} onClick={startCheckout}>
        {busy ? <LoaderCircle size={16} className="auth-spinner" /> : <CreditCard size={16} />}
        {busy ? "กำลังเปิดหน้าชำระเงิน…" : label}
      </button>
      {error && <small role="alert" style={{ color: "#f87171" }}>{error}</small>}
    </div>
  );
}

