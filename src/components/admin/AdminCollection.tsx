"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Pencil,
  Archive,
  Check,
  X,
  Box,
  ArrowUpRight,
} from "lucide-react";
import Link from "next/link";
import { configs, type RecordData, type Lookups } from "./config";
import RecordDialog from "./RecordDialog";
import AssetUpload from "./AssetUpload";
import BulkForm from "./BulkForm";
import { money, pretty } from "@/lib/format";
import { projectQuality } from "@/lib/property-details";
export default function AdminCollection({
  entity,
  records,
  lookups,
  initialEditId,
}: {
  entity: string;
  records: RecordData[];
  lookups: Lookups;
  initialEditId?: string;
}) {
  const config = configs[entity];
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<RecordData | null | undefined>(
    initialEditId ? records.find((record) => record.id === initialEditId) : undefined,
  );
  const [confirm, setConfirm] = useState<RecordData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const router = useRouter();
  const filtered = useMemo(
    () =>
      records.filter(
        (r) =>
          JSON.stringify(r).toLowerCase().includes(query.toLowerCase()) &&
          (!filter ||
            r.status === filter ||
            r.type === filter ||
            r.role === filter),
      ),
    [records, query, filter],
  );
  const statuses = Array.from(
    new Set(
      records
        .map((r) => String(r.status || r.type || r.role || ""))
        .filter(Boolean),
    ),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 15));
  const rows = filtered.slice(
    (Math.min(page, pages) - 1) * 15,
    Math.min(page, pages) * 15,
  );
  function saved() {
    setEditing(undefined);
    router.refresh();
  }
  function display(record: RecordData, key: string) {
    if (key === "quality") { const quality = projectQuality(record); return <span title={quality.missing.join(", ")}>{quality.score}%</span>; }
    const value = record[key];
    if (key === "published")
      return (
        <span className={`badge ${value ? "AVAILABLE" : "HIDDEN"}`}>
          {value ? "Published" : "Draft"}
        </span>
      );
    if (["status", "role", "type"].includes(key))
      return <span className={`badge ${value}`}>{pretty(String(value))}</span>;
    if (["price", "startingPrice"].includes(key)) return money(String(value));
    if (key === "createdAt")
      return new Date(String(value)).toLocaleDateString("en-GB");
    if (key.endsWith("Id")) {
      const relation = config.fields.find((f) => f.key === key)?.relation;
      return lookups[relation || ""]?.find((o) => o.id === value)?.name || "—";
    }
    if (key === "url")
      return (
        <a
          href={String(value)}
          target="_blank"
          rel="noreferrer"
          className="asset-link"
        >
          Open asset <ArrowUpRight size={13} />
        </a>
      );
    return value == null ? "—" : String(value);
  }
  async function action(
    id: string,
    method: string,
    body: Record<string, unknown> = {},
  ) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch(`/api/admin/${entity}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...body }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setConfirm(null);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="eyebrow">MANAGE YOUR COLLECTION</p>
          <h1>{config.title}</h1>
          <p className="muted">{config.description}</p>
        </div>
        {config.fields.length > 0 && (
          <button className="btn" onClick={() => setEditing(null)}>
            <Plus size={17} />
            Add{" "}
            {entity === "room-types"
              ? "room type"
              : entity === "mappings"
                ? "mapping"
                : entity.replace(/s$/, "")}
          </button>
        )}
      </div>
      {entity === "assets" && <AssetUpload lookups={lookups} onSaved={saved} />}{" "}
      {entity === "mappings" && (
        <div className="mapping-guide">
          <Box size={22} />
          <div>
            <strong>Import → inspect → map → explore.</strong>
            <p>
              Upload a GLB in the asset library first. Its actual scene nodes
              become available below. Link a node to a floor or residence, then
              associate that asset with a building. Merged meshes support visual
              display only.
            </p>
            <Link href="/admin/assets" className="text-button">
              Open asset library
            </Link>
          </div>
        </div>
      )}
      {(entity === "floors" || entity === "rooms") && (
        <BulkForm kind={entity} lookups={lookups} onSaved={saved} />
      )}
      <div className="admin-table">
        <div className="table-toolbar">
          <div className="table-search">
            <Search size={17} />
            <input
              aria-label={`Search ${config.title}`}
              placeholder={`Search ${config.title.toLowerCase()}…`}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
          {statuses.length > 0 && (
            <select
              aria-label="Filter by status or type"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses / types</option>
              {statuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}
          <span>{filtered.length} records</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {config.columns.map((c) => (
                  <th key={c}>
                    {pretty(c.replace(/([A-Z])/g, " $1").replace(" Id", ""))}
                  </th>
                ))}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  {config.columns.map((c) => (
                    <td key={c}>{display(r, c)}</td>
                  ))}
                  <td>
                    <div className="table-actions">
                      {config.fields.length > 0 && (
                        <>
                          <button
                            aria-label={`Edit ${r.name || r.roomNumber || r.nodeName || "record"}`}
                            onClick={() => setEditing(r)}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            aria-label={`Archive or remove ${r.name || r.roomNumber || "record"}`}
                            onClick={() => setConfirm(r)}
                          >
                            <Archive size={16} />
                          </button>
                        </>
                      )}
                      {entity === "bookings" && r.status === "PENDING" && (
                        <>
                          <button
                            className="approve"
                            disabled={busy}
                            onClick={() =>
                              action(r.id, "PATCH", { status: "APPROVED" })
                            }
                          >
                            <Check size={15} />
                            Approve
                          </button>
                          <button
                            disabled={busy}
                            onClick={() =>
                              action(r.id, "PATCH", { status: "REJECTED" })
                            }
                          >
                            <X size={15} />
                            Reject
                          </button>
                        </>
                      )}
                      {entity === "users" && (
                        <Link
                          href={`/admin/bookings?customer=${encodeURIComponent(String(r.email))}`}
                          className="text-button"
                        >
                          History
                        </Link>
                      )}
                      {entity === "projects" && Boolean(r.published) && (
                        <Link
                          aria-label="View published project"
                          href={`/projects/${r.slug}`}
                        >
                          <ArrowUpRight size={16} />
                        </Link>
                      )}
                      {entity === "assets" &&
                        ["GLB", "GLTF"].includes(String(r.type)) && (
                          <Link href="/admin/mappings" className="text-button">
                            Map nodes
                          </Link>
                        )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <div className="empty">
              <p>No matching records.</p>
            </div>
          )}
        </div>
        <div className="table-pagination">
          <span>
            Page {Math.min(page, pages)} of {pages}
          </span>
          <div className="row">
            <button
              className="btn light"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </button>
            <button
              className="btn light"
              disabled={page >= pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      {editing !== undefined && (
        <RecordDialog
          key={editing?.id || "new"}
          entity={entity}
          record={editing}
          lookups={lookups}
          onClose={() => setEditing(undefined)}
          onSaved={saved}
        />
      )}{" "}
      {confirm && (
        <div className="confirm-backdrop">
          <section
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
          >
            <h2 id="confirm-title">
              {["projects", "buildings", "rooms"].includes(entity)
                ? "Archive this record?"
                : "Remove this record?"}
            </h2>
            <p>
              {["projects", "buildings", "rooms"].includes(entity)
                ? "It will be hidden from customers. You can restore it from the editor."
                : "Records that are still in use cannot be removed."}
            </p>
            <div className="row">
              <button
                className="btn light"
                autoFocus
                onClick={() => setConfirm(null)}
              >
                Keep record
              </button>
              <button
                className="btn"
                disabled={busy}
                onClick={() => action(confirm.id, "DELETE")}
              >
                {busy ? "Updating…" : "Confirm"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
