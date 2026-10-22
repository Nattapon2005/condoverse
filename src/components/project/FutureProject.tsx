import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Box,
  MapPin,
  Orbit,
  ScanLine,
} from "lucide-react";
import { Header, Footer } from "@/components/Header";
import FavoriteButton from "@/components/account/FavoriteButton";
import RecentView from "@/components/account/RecentView";
import type { ProjectData } from "@/lib/types";
import catalog from "@/content/residence-catalog.json";
import photographs from "@/content/residence-photos.json";
import { selectCinematicScenes, type CinematicScene } from "./cinematic-scenes";
import { residenceDetails } from "@/content/residence-details";
import ProjectLocationMap, { hasMapCoordinates } from "./ProjectLocationMap";
import PropertyFacts from "./PropertyFacts";
import ResidenceStory from "./ResidenceStory";
import "./residence-story.css";
import CinematicSequence from "./CinematicSequence";
import "./future-project.css";

export default function FutureProject({
  project: p,
}: {
  project: ProjectData;
}) {
  const source = catalog.find((entry) => entry.slug === p.slug);
  const details = residenceDetails[p.slug];
  const coordinates = hasMapCoordinates(p.latitude, p.longitude);
  return (
    <div className="fx-project">
      <Header />
      <RecentView projectId={p.id} />
      <main>
        <CinematicSequence
          cover={p.coverImage}
          scenes={selectCinematicScenes(p.coverImage, p.name, source ? (photographs as Record<string, CinematicScene[]>)[source.assetRoot] || [] : [])}
          credit={source?.credit || p.name}
          name={p.name}
          slug={p.slug}
          location={[p.district, p.province, p.country].filter(Boolean).join(" · ")}
          coordinates={coordinates ? `${p.latitude.toFixed(4)}° / ${p.longitude.toFixed(4)}°` : undefined}
        />
        <section className="fx-overview fx-container" id="residence-overview">
          <div className="fx-section-top">
            <Link href="/explore">
              <ArrowLeft size={15} /> Back to collection
            </Link>
            <span>RESIDENCE DOSSIER / 01</span>
            <FavoriteButton projectId={p.id} />
          </div>
          <div className="fx-overview-grid">
            <div>
              <p className="fx-kicker">
                <Orbit size={16} /> LIFE, FROM A NEW PERSPECTIVE
              </p>
              <h2>
                A place beyond
                <br />
                <em>the ordinary.</em>
              </h2>
              <p className="fx-description">{p.description}</p>
              <div className="fx-location-inline">
                <MapPin size={15} />
                {p.district} · {p.province} · {p.country}
              </div>
            </div>
            <aside className="fx-dossier">
              <div className="fx-panel-label">
                <span className="fx-status-dot" /> YOUR NEXT ADDRESS
                <ScanLine size={18} />
              </div>
              <p>International residence collection</p>
              <strong className="fx-price">{p.province}</strong>
              <dl className="fx-dossier-meta">
                <div><dt>Country</dt><dd>{p.country}</dd></div>
                <div><dt>Neighbourhood</dt><dd>{p.district}</dd></div>
                <div><dt>Address</dt><dd>{p.address}</dd></div>
              </dl>
              {source && <a className="fx-dossier-official" href={source.reference} target="_blank" rel="noreferrer">Visit the official project <ArrowUpRight size={15} /></a>}
              <Link className="fx-button" href={`/projects/${p.slug}/3d`}>
                <Box size={18} />
                Explore building in 3D
                <ArrowUpRight size={18} />
              </Link>
              <small>Rooms, prices and 3D models are demonstration data, not actual project inventory.</small>
            </aside>
          </div>
        </section>
        {details && source && <ResidenceStory details={details} name={p.name} assetRoot={source.assetRoot} reference={source.reference} credit={source.credit} />}
        <div className="fx-container"><PropertyFacts project={p} /></div>
        <section className="fx-destination fx-container">
          <div className="fx-destination-copy">
            <p className="fx-kicker">03 / YOUR PLACE IN THE WORLD</p>
            <h2>
              Find your
              <br />
              <em>coordinates.</em>
            </h2>
            <p>
              {p.address}
              <br />
              {p.district}, {p.province}, {p.country}
            </p>
            <a
              className="fx-link"
              href={coordinates ? `https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=18/${p.latitude}/${p.longitude}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.address + ", " + p.country)}`}
              target="_blank"
              rel="noreferrer"
            >
              View location on map
              <ArrowUpRight size={17} />
            </a>
          </div>
          <ProjectLocationMap name={p.name} address={p.address} country={p.country} latitude={p.latitude} longitude={p.longitude} />
        </section>
        <section className="fx-entry fx-container">
          <p className="fx-kicker">THE NEXT DIMENSION IS YOURS</p>
          <h2>
            Step into <em>{p.name}.</em>
          </h2>
          <Link className="fx-button" href={`/projects/${p.slug}/3d`}>
            Launch 3D exploration
            <ArrowUpRight size={20} />
          </Link>
          <p className="fx-source-note">
            Project information & photography:{" "}
            <a
              href={source?.reference || "/explore"}
              target="_blank"
              rel="noreferrer"
            >
              {source?.credit || p.name}
            </a>
            . Room availability, prices and 3D models shown here are demonstration data. Contact the developer for current project details.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
