import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Header, Footer } from "@/components/Header";
import BookingForm from "@/components/account/BookingForm";
import { currentUser } from "@/lib/auth";
import { getRoom } from "@/lib/projects";
import { money } from "@/lib/format";
import { ArrowLeft } from "lucide-react";
import "@/components/account/account.css";
export const dynamic = "force-dynamic";
export default async function Booking({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  const user = await currentUser();
  if (!user) redirect(`/login?callbackUrl=/booking/${roomId}`);
  const r = await getRoom(roomId);
  if (!r) notFound();
  const p = r.floor!.building.project;
  return (
    <>
      <Header />
      <main className="shell page-section">
        <Link href={`/rooms/${r.id}`} className="row muted">
          <ArrowLeft size={16} /> Back to residence
        </Link>
        <div className="booking-heading">
          <p className="eyebrow">YOUR NEXT CHAPTER</p>
          <h1>
            Make room for
            <br />
            what comes next.
          </h1>
          <p className="muted">
            Your reservation, one considered step at a time.
          </p>
        </div>
        <div className="booking-grid">
          <div className="panel">
            <h2>Your details</h2>
            <p className="muted">
              {user.name} · {user.email}
            </p>
            {r.status === "AVAILABLE" ? (
              <BookingForm roomId={r.id} phone={user.phone || ""} listingType={r.listingType} price={r.price} rentalPrice={r.rentalPrice} />
            ) : (
              <div className="notice">
                This residence is no longer available.{" "}
                <Link href={`/projects/${p.slug}/3d`}>
                  Choose another residence.
                </Link>
              </div>
            )}
          </div>
          <aside className="booking-summary">
            <img src={p.coverImage} alt={p.name} />
            <div>
              <p className="eyebrow">
                {p.province} · {p.country}
              </p>
              <h2>{p.name}</h2>
              <p>Residence {r.roomNumber}</p>
              <dl>
                {[
                  ["Building", r.floor!.building.name],
                  ["Floor", r.floor!.name],
                  ["Layout", r.roomType.name],
                  ["Living area", `${r.roomType.sizeSqm} m²`],
                  ["Orientation", r.direction],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="summary-price">
                <span>{r.listingType === "RENT" ? "ค่าเช่ารายเดือน" : "ราคาขาย"}</span>
                <strong>{money(r.listingType === "RENT" ? r.rentalPrice || 0 : r.price)}</strong>
                {r.listingType === "BOTH" && <p>ค่าเช่า {money(r.rentalPrice || 0)} / เดือน</p>}
              </div>
              <p className="fine-print">No payment is taken at this stage.</p>
            </div>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
