"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import LocationSearch from "@/components/admin/LocationSearch";
import AddressFields from "@/components/admin/AddressFields";
import DetailInputs from "@/components/admin/DetailInputs";

type Values = {
  projectName: string; description: string; addressLine: string; subdistrict: string;
  district: string; province: string; postalCode: string; country: string;
  latitude: string; longitude: string; startingPrice: string;
  contactName: string; contactPhone: string;
};
const fields: { key: keyof Values; label: string; placeholder?: string; required?: boolean }[] = [
  { key: "projectName", label: "ชื่อคอนโด / โครงการ", required: true },
  { key: "addressLine", label: "บ้านเลขที่และถนน", placeholder: "1771/1 ถ. พัฒนาการ", required: true },
  { key: "subdistrict", label: "แขวง / ตำบล", placeholder: "สวนหลวง", required: true },
  { key: "district", label: "เขต / อำเภอ", placeholder: "สวนหลวง", required: true },
  { key: "province", label: "จังหวัด", placeholder: "กรุงเทพมหานคร", required: true },
  { key: "postalCode", label: "รหัสไปรษณีย์", placeholder: "10250", required: true },
  { key: "country", label: "ประเทศ", required: true },
  { key: "startingPrice", label: "ราคาเริ่มต้น (บาท)", required: true },
  { key: "contactName", label: "ชื่อผู้ติดต่อ", required: true },
  { key: "contactPhone", label: "เบอร์โทรผู้ติดต่อ", required: true },
];
const initial: Values = {
  projectName: "", description: "", addressLine: "", subdistrict: "", district: "",
  province: "", postalCode: "", country: "ประเทศไทย", latitude: "", longitude: "",
  startingPrice: "", contactName: "", contactPhone: "",
};

export default function CondoSubmissionForm() {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [details, setDetails] = useState<Record<string, unknown>>({ listingType: "SALE" });
  const addressQuery = [values.addressLine, values.subdistrict, values.district, values.province, values.postalCode, values.country].filter(Boolean).join(", ");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setSuccess(false);
    try {
      const response = await fetch("/api/submissions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, details,
          latitude: values.latitude.trim() ? Number(values.latitude) : null,
          longitude: values.longitude.trim() ? Number(values.longitude) : null,
          startingPrice: Number(values.startingPrice),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ส่งข้อมูลไม่สำเร็จ");
      setValues(initial); setDetails({ listingType: "SALE" }); setSuccess(true); router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "ส่งข้อมูลไม่สำเร็จ"); }
    finally { setBusy(false); }
  }
  return <form className="condo-form" onSubmit={(event) => void submit(event)}>
    <div className="condo-form-grid">
      {fields.filter(field => !["country", "province", "district", "subdistrict", "postalCode"].includes(field.key)).map((field) => <label key={field.key}>
        {field.label}{field.required && " *"}
        <input required={field.required} value={values[field.key]} placeholder={field.placeholder}
          type={field.key === "startingPrice" ? "number" : field.key === "contactPhone" ? "tel" : "text"}
          min={field.key === "startingPrice" ? "1" : undefined} maxLength={field.key === "postalCode" ? 20 : 190}
          onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} />
      </label>)}
      <label className="full">รายละเอียดโครงการ
        <textarea maxLength={10000} value={values.description} onChange={(event) => setValues((current) => ({ ...current, description: event.target.value }))} />
      </label>
    </div>
    <AddressFields value={values} onChange={patch => setValues(current => ({ ...current, ...patch, latitude: "", longitude: "" }))} />
    <LocationSearch key={addressQuery} endpoint="/api/submissions/geocode" locale="th" initialQuery={addressQuery}
      onSelect={(location) => setValues((current) => ({ ...current, latitude: String(location.latitude), longitude: String(location.longitude) }))} />
    <div className="condo-form-grid">
      <label>ละติจูด *<input required type="number" step="any" min="-90" max="90" value={values.latitude} onChange={(event) => setValues((current) => ({ ...current, latitude: event.target.value }))} /></label>
      <label>ลองจิจูด *<input required type="number" step="any" min="-180" max="180" value={values.longitude} onChange={(event) => setValues((current) => ({ ...current, longitude: event.target.value }))} /></label>
    </div>
    <p className="muted">ตรวจตำแหน่งจากผลการค้นหาก่อนส่งข้อมูล โครงการจะขึ้นบนแผนที่โลกหลังผู้ดูแลตรวจสอบและเผยแพร่</p>
    <DetailInputs values={details} onChange={(key,value) => setDetails(current => ({ ...current, [key]: value }))} />
    {error && <p className="error-box" role="alert">{error}</p>}
    {success && <p className="notice" role="status">ส่งข้อมูลแล้ว ผู้ดูแลจะตรวจสอบก่อนเผยแพร่ <Link href="/dashboard/submissions">ติดตามคำขอของฉัน →</Link></p>}
    <button className="btn" disabled={busy}>{busy ? "กำลังส่ง..." : "ส่งข้อมูลคอนโด"}</button>
  </form>;
}
