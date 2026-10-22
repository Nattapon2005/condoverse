import { ArrowUpRight, MapPin, Navigation } from "lucide-react";
import "./project-location-map.css";

type Props = {
  name: string;
  address: string;
  country: string;
  latitude: number;
  longitude: number;
};

export function hasMapCoordinates(latitude: number, longitude: number) {
  return Number.isFinite(latitude) && Number.isFinite(longitude)
    && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
}

export default function ProjectLocationMap({ name, address, country, latitude, longitude }: Props) {
  const valid = hasMapCoordinates(latitude, longitude);
  const destination = valid ? latitude + "," + longitude : [name, address, country].filter(Boolean).join(", ");
  const openMap = valid
    ? "https://www.openstreetmap.org/?" + new URLSearchParams({ mlat: String(latitude), mlon: String(longitude) }) + "#map=16/" + latitude + "/" + longitude
    : "https://www.google.com/maps/search/?" + new URLSearchParams({ api: "1", query: destination });
  const directions = "https://www.google.com/maps/dir/?" + new URLSearchParams({ api: "1", destination });
  // Keep the embedded Web Mercator viewport within the provider's supported bounds.
  const centerLat = Math.max(-85, Math.min(85, latitude));
  const bbox = [Math.max(-180, longitude - .012), Math.max(-85.05, centerLat - .008), Math.min(180, longitude + .012), Math.min(85.05, centerLat + .008)].join(",");
  const embed = "https://www.openstreetmap.org/export/embed.html?" + new URLSearchParams({ bbox, layer: "mapnik", marker: latitude + "," + longitude });

  return (
    <section className="project-location-map" aria-label={"Location of " + name}>
      <div className="project-map-heading">
        <span className="project-map-pin"><MapPin size={19} aria-hidden="true" /></span>
        <div><span>EXPLORE THE NEIGHBOURHOOD</span><h3>{name}</h3></div>
      </div>
      {valid ? <iframe
        className="project-map-frame"
        title={"Interactive location map of " + name}
        src={embed}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      /> : <div className="project-map-unavailable"><MapPin size={30} aria-hidden="true" /><p>Precise location coming soon.</p><span>Open the map to search by address.</span></div>}
      <div className="project-map-footer">
        <p>{valid ? Math.abs(latitude).toFixed(4) + "° " + (latitude >= 0 ? "N" : "S") + " / " + Math.abs(longitude).toFixed(4) + "° " + (longitude >= 0 ? "E" : "W") : country}</p>
        <div className="project-map-actions">
          <a href={openMap} target="_blank" rel="noreferrer">Open map <ArrowUpRight size={16} aria-hidden="true" /></a>
          <a className="project-map-directions" href={directions} target="_blank" rel="noreferrer"><Navigation size={15} aria-hidden="true" /> Get directions</a>
        </div>
        <small>Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></small>
      </div>
    </section>
  );
}
