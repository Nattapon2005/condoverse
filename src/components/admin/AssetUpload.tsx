"use client";
import { useState } from "react";
import { Upload } from "lucide-react";
import type { Lookups } from "./config";
export default function AssetUpload({
  lookups,
  onSaved,
}: {
  lookups: Lookups;
  onSaved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="upload-panel"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        const form = e.currentTarget;
        try {
          const r = await fetch("/api/admin/upload", {
            method: "POST",
            body: new FormData(form),
          });
          const d = await r.json();
          if (!r.ok) throw new Error(d.error);
          form.reset();
          onSaved();
        } catch (e) {
          setError(e instanceof Error ? e.message : "Upload failed.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div>
        <Upload size={24} />
        <h3>Bring your project to life.</h3>
        <p>
          GLB / embedded GLTF, images, floor plans, 360° panoramas, or video. Up
          to 50 MB.
        </p>
      </div>
      <div className="upload-controls">
        <label>
          File
          <input
            type="file"
            name="file"
            accept=".glb,.gltf,.jpg,.jpeg,.png,.webp,.avif,.mp4"
            required
          />
        </label>
        <label>
          Project
          <select name="projectId">
            <option value="">Shared asset</option>
            {lookups.projects?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Image purpose
          <select name="type">
            <option>IMAGE</option>
            <option>PANORAMA</option>
            <option>FLOOR_PLAN</option>
            <option>TEXTURE</option>
          </select>
        </label>
        <button className="btn" disabled={busy}>
          {busy ? "Uploading…" : "Upload asset"}
        </button>
      </div>
      {error && (
        <p role="alert" className="error-box">
          {error}
        </p>
      )}
    </form>
  );
}
