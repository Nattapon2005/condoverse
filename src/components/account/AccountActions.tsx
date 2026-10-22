"use client";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { LoaderCircle, LogOut } from "lucide-react";
export function SignOut() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  async function logout() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await signOut({ callbackUrl: "/" });
    } catch {
      setError("Could not sign out. Please try again.");
      pending.current = false;
      setBusy(false);
    }
  }
  return <div className="auth-signout-wrap">
    <button type="button" className="auth-action auth-signout" disabled={busy} aria-busy={busy} onClick={logout}>
      {busy ? <LoaderCircle className="auth-action-spinner" size={17} aria-hidden="true" /> : <LogOut size={17} aria-hidden="true" />}
      <span aria-live="polite">{busy ? "Signing out…" : "Sign out"}</span>
    </button>
    {error && <p className="auth-action-error" role="alert">{error}</p>}
  </div>;
}
export function CancelBooking({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const router = useRouter();
  return (
    <div>
      {confirm ? (
        <div className="row wrap">
          <span>Cancel this request?</span>
          <button
            className="btn light"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await fetch("/api/bookings", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ id }),
                });
                const d = await r.json();
                if (!r.ok) throw new Error(d.error);
                router.refresh();
                setConfirm(false);
              } catch (e) {
                setError(e instanceof Error ? e.message : "Could not cancel.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Cancelling…" : "Yes, cancel request"}
          </button>
          <button className="text-button" onClick={() => setConfirm(false)}>
            Keep request
          </button>
        </div>
      ) : (
        <button className="text-button" onClick={() => setConfirm(true)}>
          Cancel request
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
