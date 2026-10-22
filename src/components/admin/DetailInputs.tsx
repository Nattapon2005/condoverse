"use client";
import { projectDetails } from "./detail-fields";
import { useId } from "react";
export default function DetailInputs({ values, onChange }: { values: Record<string, unknown>; onChange: (key: string, value: unknown) => void }) {
  const id = useId();
  return <details className="address-fields"><summary>รายละเอียดโครงการ ราคา และผู้ติดต่อเพิ่มเติม</summary><p>กรอกเท่าที่ทราบ เว้นช่องว่างเมื่อยังไม่มีข้อมูล</p><div className="condo-form-grid">
    {projectDetails.filter(f => f.key !== "publicContactFields").map(f => <div className="field" key={f.key}><label htmlFor={`${id}-${f.key}`}>{f.label}</label>
      {f.kind === "select" ? <select id={`${id}-${f.key}`} value={String(values[f.key] || "")} onChange={e => onChange(f.key,e.target.value || null)}><option value="">ยังไม่ระบุ</option>{f.options?.map(v => <option key={v}>{v}</option>)}</select> : <input id={`${id}-${f.key}`} type={f.kind === "number" ? "number" : f.kind === "date" ? "date" : "text"} step={f.kind === "number" ? "any" : undefined} value={String(values[f.key] ?? "")} onChange={e => onChange(f.key,e.target.value)} />}
    </div>)}
  </div><p>ข้อมูลผู้ติดต่อยังไม่เผยแพร่สาธารณะ ผู้ดูแลจะตรวจสอบก่อน</p></details>;
}
