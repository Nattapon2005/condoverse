import Link from "next/link";
import { notFound } from "next/navigation";
import { Header, Footer } from "@/components/Header";
import { RoomPreview } from "@/components/condo3d/room/RoomViewer";
import FavoriteButton from "@/components/account/FavoriteButton";
import PropertyFacts from "@/components/project/PropertyFacts";
import RecentView from "@/components/account/RecentView";
import { getRoom } from "@/lib/projects";
import { listingPrice, pretty } from "@/lib/format";
import { ArrowLeft, ArrowUpRight, Box } from "lucide-react";
import "../../residences.css";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const r = await getRoom((await params).id);
  return r
    ? {
        title: `Residence ${r.roomNumber} · ${r.floor?.building.project.name}`,
        description: `${r.roomType.name}, ${r.roomType.sizeSqm} m². ${r.viewDescription}`,
        openGraph: {
          images: [
            new URL(
              r.gallery?.[0] || r.floor!.building.project.coverImage,
              process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
            ).href,
          ],
        },
      }
    : { title: "Residence not found" };
}
export default async function Room({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const r = await getRoom((await params).id);
  if (!r) notFound();
  const project = r.floor!.building.project;
  const gallery = r.gallery?.length ? r.gallery : r.roomType.gallery || [];
  const demonstration = r.roomType.modelAsset?.metadata?.demonstration === true;
  return (
    <>
      <Header />
      <RecentView roomId={r.id} />
      <main className="shell page-section">
        <Link
          href={`/projects/${project.slug}/3d?building=${r.floor!.building.id}&floor=${r.floorId}`}
          className="row muted"
        >
          <ArrowLeft size={15} /> {project.name} · {r.floor!.name}
        </Link>
        <div className="room-heading">
          <div>
            <h1>Residence {r.roomNumber}</h1>
            <span className="muted">
              {r.roomType.name} · {r.floor!.building.name}
            </span>
          </div>
          <div className="row">
            <span className={`badge ${r.status}`}>{pretty(r.status)}</span>
            <FavoriteButton roomId={r.id} />
          </div>
        </div>
        <div className="room-overview">
          <div className="room-preview">
            <RoomPreview room={r} />
            <Link href={`/rooms/${r.id}/3d`} className="btn light">
              <Box size={17} /> Explore your space <ArrowUpRight size={17} />
            </Link>
          </div>
          <aside>
            <p className="eyebrow">CONSIDERED IN EVERY DETAIL</p>
            <h2>
              A little more
              <br />
              room for living.
            </h2>
            <p className="muted">{r.roomType.description}</p>
            <div className="room-specs">
              <span>
                <strong>{r.roomType.bedrooms}</strong>Bedrooms
              </span>
              <span>
                <strong>{r.roomType.bathrooms}</strong>Bathrooms
              </span>
              <span>
                <strong>{r.roomType.sizeSqm} m²</strong>Living area
              </span>
            </div>
            <p className="muted">
              {r.direction} facing · {r.viewDescription}
            </p>
            <h2>{demonstration ? "Demo price · " : ""}{listingPrice(r)}</h2>
            {r.status === "AVAILABLE" ? (
              <Link href={`/booking/${r.id}`} className="btn warm">
                Reserve this residence <ArrowRightIcon />
              </Link>
            ) : (
              <div className="notice">
                This residence is currently {r.status.toLowerCase()}.{" "}
                <Link href={`/projects/${project.slug}/3d`}>
                  Explore other residences.
                </Link>
              </div>
            )}
          </aside>
        </div>
        <PropertyFacts room={r} />
        {gallery.length > 0 && (
          <section aria-label="Residence gallery" className="residence-room-gallery">
            <h2>{demonstration ? "Illustrative interior · 3D visualizations" : "Residence gallery"}</h2>
            {demonstration && <p className="muted">Shared sample interior and floor plan. These renders do not represent a verified layout for this unit.</p>}
            <div className="residence-room-images">
              {gallery.map((url, index) => <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={`${demonstration ? "Illustrative" : "Residence"} interior ${index + 1}`} loading="lazy" /></a>)}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
function ArrowRightIcon() {
  return <ArrowUpRight size={18} />;
}
