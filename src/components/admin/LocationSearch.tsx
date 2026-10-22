"use client";
import { useRef, useState } from "react";
import type { LocationResult } from "@/lib/geocoding";

export default function LocationSearch({ initialQuery, onSelect, endpoint = "/api/admin/geocode", locale = "en" }: {
  initialQuery: string;
  onSelect: (location: LocationResult) => void;
  endpoint?: string;
  locale?: "en" | "th";
}) {
  const thai = locale === "th";
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<LocationResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const version = useRef(0);
  async function search() {
    const current = ++version.current;
    setBusy(true);
    setResults([]);
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || (thai ? "ค้นหาตำแหน่งไม่สำเร็จ" : "Unable to search locations."));
      if (current !== version.current) return;
      setResults(data.results);
      setMessage(data.results.length ? (thai ? "เลือกตำแหน่งที่ตรงกับคอนโดเพื่อใส่พิกัด" : "Choose the matching location to fill coordinates.") : (thai ? "ไม่พบตำแหน่ง ลองค้นหาถนนหรือจุดสังเกตใกล้เคียง หรือกรอกพิกัดเอง" : "No locations found. Try a landmark, street and city, or enter coordinates manually."));
    } catch (error) {
      if (current === version.current) setMessage(error instanceof Error ? error.message : (thai ? "ค้นหาตำแหน่งไม่สำเร็จ" : "Unable to search locations."));
    } finally {
      if (current === version.current) setBusy(false);
    }
  }
  return (
    <section className="location-search" aria-label="Project location search">
      <label htmlFor="location-query">{thai ? "ค้นหาพิกัดคอนโด" : "Find project coordinates"}</label>
      <p className="muted">{thai ? "ค้นหาชื่อโครงการ ถนน หรือจุดสังเกตพร้อมจังหวัด แล้วตรวจตำแหน่งก่อนส่งข้อมูล" : "Search a project, street or landmark with its city. Check the result before saving."}</p>
      <div className="row">
        <input id="location-query" value={query} maxLength={300} placeholder={thai ? "ชื่อโครงการหรือที่อยู่ จังหวัด ประเทศ" : "Project or address, city, country"}
          onChange={(event) => { ++version.current; setBusy(false); setQuery(event.target.value); setResults([]); setMessage(""); }}
          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); if (!busy && query.trim().length >= 3) void search(); } }} />
        <button className="btn" type="button" disabled={busy || query.trim().length < 3} onClick={search}>{busy ? (thai ? "กำลังค้นหา..." : "Searching…") : (thai ? "ค้นหาตำแหน่ง" : "Find location")}</button>
      </div>
      <p role="status">{message}</p>
      <div className="location-results">
        {results.map((result, index) => (
          <div className="location-result" key={`${result.latitude}:${result.longitude}:${index}`}>
            <span>{result.label}<small>{result.latitude.toFixed(6)}, {result.longitude.toFixed(6)}</small></span>
            <a href={`https://www.openstreetmap.org/?mlat=${result.latitude}&mlon=${result.longitude}#map=18/${result.latitude}/${result.longitude}`} target="_blank" rel="noreferrer">{thai ? "ดูแผนที่" : "View map"}</a>
            <button type="button" className="btn light" onClick={() => { onSelect(result); setResults([]); setMessage(thai ? `เลือกพิกัด ${result.label} แล้ว ตรวจละติจูดและลองจิจูดด้านล่างก่อนส่งข้อมูล` : `Coordinates selected: ${result.label}. Review latitude and longitude below, then save the project.`); }}>{thai ? "ใช้ตำแหน่งนี้" : "Use location"}</button>
          </div>
        ))}
      </div>
      <small>Search by Photon · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></small>
    </section>
  );
}
