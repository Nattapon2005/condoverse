"use client";
import { useEffect, useRef, useState } from "react";
type DocumentInfo = { id: string; name: string; category: string; size: number };
export default function PrivateDocuments({ projectId }: { projectId: string }) {
  const [files,setFiles] = useState<DocumentInfo[]>([]);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [category,setCategory] = useState("OWNERSHIP");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { const controller = new AbortController(); fetch(`/api/admin/documents?projectId=${projectId}`, { signal: controller.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setFiles(d); }).catch(e => { if (e.name !== "AbortError") setError(e.message); }); return () => controller.abort(); },[projectId]);
  async function upload() {
    const file = input.current?.files?.[0];
    if (!file) { setError("เลือกไฟล์ก่อนอัปโหลด"); return; }
    setBusy(true); setError("");
    try { const form = new FormData(); form.set("file",file); form.set("projectId",projectId); form.set("category",category);
      const response = await fetch("/api/admin/documents", { method:"POST", body:form }); const data = await response.json(); if (!response.ok) throw new Error(data.error); setFiles(current => [data,...current]); if(input.current) input.current.value = "";
    } catch(e) { setError(e instanceof Error ? e.message : "อัปโหลดไม่สำเร็จ"); } finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!window.confirm("ลบเอกสารนี้ถาวรหรือไม่?")) return;
    setBusy(true); setError("");
    try { const response = await fetch(`/api/admin/documents/${id}`,{ method:"DELETE" }); const data = await response.json(); if(!response.ok) throw new Error(data.error); setFiles(current=>current.filter(file=>file.id!==id)); } catch(e) { setError(e instanceof Error ? e.message : "ลบไม่สำเร็จ"); } finally { setBusy(false); }
  }
  return <section className="address-fields"><h3>เอกสารส่วนตัว</h3><p>เฉพาะผู้ดูแลระบบ · PDF / PNG / JPEG ไม่เกิน 5 MB · อัปโหลดแยกจากการบันทึกฟอร์ม</p>
    <label>ประเภทเอกสาร<select value={category} onChange={e=>setCategory(e.target.value)}><option value="OWNERSHIP">ยืนยันสิทธิ์</option><option value="AGENT_AUTHORIZATION">มอบอำนาจนายหน้า</option><option value="OTHER">อื่น ๆ</option></select></label>
    <label>ไฟล์เอกสาร<input ref={input} type="file" accept=".pdf,.png,.jpg,.jpeg" /></label><button type="button" className="btn light" disabled={busy} onClick={()=>void upload()}>อัปโหลดเอกสารส่วนตัว</button>
    <ul>{files.map(file=><li key={file.id}><a href={`/api/admin/documents/${file.id}`}>{file.name}</a> · {Math.ceil(file.size/1024)} KB <button type="button" disabled={busy} onClick={()=>void remove(file.id)}>ลบ</button></li>)}</ul>
    {error && <p role="alert" className="error-box">{error}</p>}
  </section>;
}
