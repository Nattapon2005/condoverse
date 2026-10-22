"use client";
import { useId, useSyncExternalStore } from "react";
import "./address-fields.css";
import countries from "@/content/countries-th.json";
import { thaiAddress, isThailand } from "@/lib/geography";
type Address = { country: string; province: string; district: string; subdistrict: string; postalCode: string };
const subscribe = () => () => {};
export default function AddressFields({ value, onChange }: { value: Address; onChange: (patch: Partial<Address>) => void }) {
  const id = useId();
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const thai = isThailand(value.country);
  const provinceRows = thaiAddress.filter(r => r.provinceNameTh === value.province || r.provinceNameEn === value.province);
  const districtRows = provinceRows.filter(r => r.districtNameTh === value.district || r.districtNameEn === value.district);
  const unique = (values: string[]) => [...new Set(values)].sort();
  function select(key: keyof Address, label: string, options: string[], disabled = false) {
    return <label className="field" htmlFor={`${id}-${key}`}>{label} *
      <select id={`${id}-${key}`} required value={value[key]} disabled={!hydrated || disabled} onChange={event => {
        const next = event.target.value;
        if (key === "country") onChange({ country: next, province: "", district: "", subdistrict: "", postalCode: "" });
        else if (key === "province") onChange({ province: next, district: "", subdistrict: "", postalCode: "" });
        else if (key === "district") onChange({ district: next, subdistrict: "", postalCode: "" });
        else onChange({ subdistrict: next, postalCode: String(districtRows.find(r => r.subdistrictNameTh === next)?.postalCode || "") });
      }}><option value="">เลือก{label}</option>
        {value[key] && !options.includes(value[key]) && <option value={value[key]}>{value[key]} (ข้อมูลเดิม)</option>}
        {options.map(option => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>;
  }
  return <fieldset className="address-fields"><legend>ที่ตั้งโครงการ / LOCATION</legend><p>เลือกตามลำดับ เพื่อเก็บที่อยู่แต่ละส่วนอย่างถูกต้อง</p><div className="form-grid condo-form-grid">
    {select("country", "ประเทศ", countries)}
    {thai ? <>{select("province", "จังหวัด", unique(thaiAddress.map(r => r.provinceNameTh)))}
      {select("district", "เขต / อำเภอ", unique(provinceRows.map(r => r.districtNameTh)), !value.province)}
      {select("subdistrict", "แขวง / ตำบล", unique(districtRows.map(r => r.subdistrictNameTh)), !value.district)}</>
      : ([ ["province", "รัฐ / จังหวัด"], ["district", "เมือง / เขต"], ["subdistrict", "แขวง / ย่าน"] ] as const).map(([key,label]) => <label className="field" key={key}>{label} *<input required maxLength={190} value={value[key]} onChange={e => onChange({ [key]: e.target.value })} /></label>)}
    <label className="field">รหัสไปรษณีย์ *<input required maxLength={20} value={value.postalCode} onChange={e => onChange({ postalCode: e.target.value })} /></label>
  </div></fieldset>;
}
