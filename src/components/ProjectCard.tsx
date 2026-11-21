import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { listingPrice } from "@/lib/format";
import type { ProjectData } from "@/lib/types";
import FavoriteButton from "./account/FavoriteButton";
export default function ProjectCard({ project: p }: { project: ProjectData }) {
  const isBoosted = Boolean(p.boostedUntil && new Date(p.boostedUntil) > new Date());
  return (
    <article className={`project-card ${isBoosted ? "is-boosted" : ""}`}>
      <div className="project-card-photo">
        <Link href={`/projects/${p.slug}`}>
          <img
            src={p.coverImage}
            alt={`${p.name}, ${p.province}`}
            loading="lazy"
          />
        </Link>
        <span className="project-photo-tag">
          {isBoosted ? "★ Featured · แนะนำ" : "Architectural collection"}
        </span>
        <FavoriteButton projectId={p.id} />
      </div>
      <div className="project-card-info">
        <div>
          <p className="eyebrow">
            {p.district} · {p.country}
          </p>
          <Link href={`/projects/${p.slug}`}>
            <h2>{p.name}</h2>
          </Link>
          <p className="muted row">
            <MapPin size={14} />
            {p.province}, {p.country}
          </p>
        </div>
        <Link
          href={`/projects/${p.slug}`}
          aria-label={`Explore ${p.name}`}
          className="icon-btn"
        >
          <ArrowUpRight size={20} />
        </Link>
      </div>
      <div className="project-card-bottom">
        <span className="muted">Demo price from</span>
        <span>{listingPrice(p)}</span>
      </div>
    </article>
  );
}
