"use client";
import { useEffect, useRef, useState } from "react";
import { X, Save } from "lucide-react";
import { configs, type RecordData, type Lookups } from "./config";
import LocationSearch from "./LocationSearch";
import AddressFields from "./AddressFields";
import { projectQuality } from "@/lib/property-details";
import PrivateDocuments from "./PrivateDocuments";
export default function RecordDialog({
  entity,
  record,
  lookups,
  onClose,
  onSaved,
}: {
  entity: string;
  record: RecordData | null;
  lookups: Lookups;
  onClose: () => void;
  onSaved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const config = configs[entity];
  const initial = Object.fromEntries(
    config.fields.map((f) => [
      f.key,
      record?.[f.key] ?? (f.default !== undefined ? f.default : (f.kind === "checkbox" ? false : "")),
    ]),
  );
  const [values, setValues] = useState<Record<string, unknown>>(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [changeReason, setChangeReason] = useState("");
  const [verifyNow, setVerifyNow] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="record-dialog" onCancel={onClose}>
      <div className="dialog-header">
        <div>
          <p className="eyebrow">CONDOVERSE STUDIO</p>
          <h2>{record ? "Edit record" : "Add new record"}</h2>
        </div>
        <button
          className="icon-btn"
          onClick={onClose}
          aria-label="Close editor"
        >
          <X size={20} />
        </button>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            const data = { ...values };
            for (const f of config.fields) {
              if (f.kind === "number") data[f.key] = data[f.key] === "" || data[f.key] == null ? null : Number(data[f.key]);
              if (f.kind === "select" && !f.required && !f.relation && data[f.key] === "") data[f.key] = null;
              if (f.kind === "json" && typeof data[f.key] === "string")
                data[f.key] = JSON.parse(String(data[f.key]));
            }
            const r = await fetch(`/api/admin/${entity}`, {
              method: record ? "PATCH" : "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...data,
                changeReason, verifyNow,
                ...(record ? { id: record.id } : {}),
              }),
            });
            const result = await r.json();
            if (!r.ok) throw new Error(result.error);
            onSaved();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Unable to save record.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {entity === "projects" && <AddressFields value={{ country: String(values.country || ""), province: String(values.province || ""), district: String(values.district || ""), subdistrict: String(values.subdistrict || ""), postalCode: String(values.postalCode || "") }} onChange={patch => setValues(current => ({ ...current, ...patch, latitude: "", longitude: "" }))} />}
        {entity === "projects" && (
          <LocationSearch
            initialQuery={[values.address, values.province, values.country].filter(Boolean).join(", ")}
            onSelect={(location) => setValues((current) => ({ ...current, latitude: location.latitude, longitude: location.longitude }))}
          />
        )}
        {entity === "projects" && <div className="quality-summary"><strong>ความครบถ้วน {projectQuality(values).score}%</strong><p>{projectQuality(values).missing.join(" · ") || "ข้อมูลพื้นฐานครบแล้ว"}</p></div>}
        <div className="form-grid">
          {config.fields.filter(f => entity !== "projects" || !["country", "province", "district", "subdistrict", "postalCode"].includes(f.key)).map((f) => {
            let options =
              f.options?.map((o) => ({ id: o, name: o })) ||
              lookups[f.relation || ""] ||
              [];
            if (f.relation === "nodes") {
              const asset = lookups.models?.find(
                (a) => a.id === values.assetId,
              );
              options = (asset?.metadata?.nodes || []).map((n) => ({
                id: n,
                name: n,
              }));
            }
            const val = values[f.key];
            const inputId = `field-${f.key}`;
            return (
              <div
                key={f.key}
                className={
                  ["textarea", "json", "checkbox"].includes(f.kind || "")
                    ? "field full"
                    : "field"
                }
              >
                <label htmlFor={inputId}>
                  {f.label}
                  {f.required ? " *" : ""}
                </label>
                {f.kind === "checks" ? <div className="contact-checks">{f.options?.map(option => <label key={option}><input type="checkbox" checked={Array.isArray(val) && val.includes(option)} onChange={e => setValues({ ...values, [f.key]: e.target.checked ? [...(Array.isArray(val) ? val : []),option] : (Array.isArray(val) ? val : []).filter(v => v !== option) })} />{({contactName:"ชื่อ",contactPhone:"โทรศัพท์",contactEmail:"อีเมล",contactLine:"LINE"} as Record<string,string>)[option]}</label>)}</div> : f.kind === "checkbox" ? (
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={Boolean(val)}
                    onChange={(e) =>
                      setValues({ ...values, [f.key]: e.target.checked })
                    }
                  />
                ) : f.kind === "select" ? (
                  <select
                    id={inputId}
                    required={f.required}
                    value={String(val || "")}
                    onChange={(e) =>
                      setValues({ ...values, [f.key]: e.target.value })
                    }
                  >
                    <option value="">None / choose…</option>
                    {options.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                ) : f.kind === "textarea" || f.kind === "json" ? (
                  <textarea
                    id={inputId}
                    spellCheck={f.kind !== "json"}
                    className={f.kind === "json" ? "json-input" : ""}
                    value={
                      f.kind === "json" && typeof val !== "string"
                        ? JSON.stringify(val, null, 2)
                        : String(val ?? "")
                    }
                    onChange={(e) =>
                      setValues({ ...values, [f.key]: e.target.value })
                    }
                  />
                ) : (
                  <input
                    id={inputId}
                    required={f.required}
                    type={f.kind === "number" ? "number" : f.kind === "date" ? "date" : "text"}
                    step="any"
                    min={f.key === "latitude" ? -90 : f.key === "longitude" ? -180 : undefined}
                    max={f.key === "latitude" ? 90 : f.key === "longitude" ? 180 : undefined}
                    value={f.kind === "date" ? String(val ?? "").slice(0,10) : String(val ?? "")}
                    onChange={(e) =>
                      setValues({ ...values, [f.key]: e.target.value })
                    }
                  />
                )}
              </div>
            );
          })}
        </div>
        {entity === "mappings" && (
          <p className="notice">
            Choose exactly one target. A merged mesh can be displayed, but needs
            separate nodes to select individual floors or rooms.
          </p>
        )}
        {entity === "projects" && <label className="consent"><input type="checkbox" checked={verifyNow} onChange={e => setVerifyNow(e.target.checked)} />ยืนยันว่าได้ตรวจสอบความถูกต้องของข้อมูลครั้งนี้แล้ว</label>}
        <label className="field">เหตุผล / บันทึกการแก้ไข<textarea maxLength={2000} value={changeReason} onChange={e => setChangeReason(e.target.value)} /></label>
        {record && <p><a href={`/admin/history?entity=${entity}&recordId=${record.id}`}>ดูประวัติการแก้ไขรายการนี้</a></p>}
        {record && entity === "projects" && <PrivateDocuments projectId={record.id} />}
        {error && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-footer">
          <button type="button" className="btn light" onClick={onClose}>
            Cancel
          </button>
          <button className="btn" disabled={busy}>
            <Save size={16} />
            {busy ? "Saving…" : record ? "Save changes" : "Create record"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
