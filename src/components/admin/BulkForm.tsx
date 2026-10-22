"use client";
import { useState } from "react";
import type { Lookups } from "./config";
export default function BulkForm({
  kind,
  lookups,
  onSaved,
}: {
  kind: "floors" | "rooms";
  lookups: Lookups;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="bulk-panel">
      <button className="text-button" onClick={() => setOpen(!open)}>
        {open ? "Close bulk creator" : `Bulk generate ${kind}`}
      </button>
      {open && (
        <form
          className="bulk-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setMessage("");
            const data = Object.fromEntries(new FormData(e.currentTarget));
            try {
              const body =
                kind === "floors"
                  ? {
                      kind,
                      buildingId: data.buildingId,
                      from: Number(data.from),
                      to: Number(data.to),
                    }
                  : {
                      kind,
                      floorId: data.floorId,
                      roomTypeId: data.roomTypeId,
                      count: Number(data.count),
                      price: Number(data.price),
                      prefix: data.prefix,
                    };
              const r = await fetch("/api/admin/bulk", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
              });
              const d = await r.json();
              if (!r.ok) throw new Error(d.error);
              setMessage(
                `Created ${d.count} records. Existing records were preserved.`,
              );
              onSaved();
            } catch (e) {
              setMessage(
                e instanceof Error ? e.message : "Unable to create records.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          {kind === "floors" ? (
            <>
              <label>
                Building
                <select name="buildingId" required>
                  <option value="">Choose building</option>
                  {lookups.buildings?.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                First floor
                <input
                  name="from"
                  type="number"
                  min={1}
                  max={200}
                  defaultValue={1}
                  required
                />
              </label>
              <label>
                Last floor
                <input
                  name="to"
                  type="number"
                  min={1}
                  max={200}
                  defaultValue={12}
                  required
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Floor
                <select name="floorId" required>
                  {lookups.floors?.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Room type
                <select name="roomTypeId" required>
                  {lookups["room-types"]?.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Number prefix
                <input name="prefix" defaultValue="05" maxLength={20} />
              </label>
              <label>
                Count
                <input
                  name="count"
                  type="number"
                  min={1}
                  max={100}
                  defaultValue={6}
                  required
                />
              </label>
              <label>
                Price (THB)
                <input
                  name="price"
                  type="number"
                  min={1}
                  defaultValue={3200000}
                  required
                />
              </label>
            </>
          )}
          <button className="btn" disabled={busy}>
            {busy ? "Creating…" : "Generate"}
          </button>
        </form>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
