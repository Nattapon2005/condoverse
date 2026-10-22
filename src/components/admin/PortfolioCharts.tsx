"use client";
import { useState } from "react";
type Point = { label: string; bookings: number; submissions: number };
export default function PortfolioCharts({ months, locations }: { months: Point[]; locations: { label: string; count: number }[] }) {
  const [metric, setMetric] = useState<"bookings" | "submissions">("bookings");
  const max = Math.max(1, ...months.map(m => m[metric]));
  const total = months.reduce((sum,m) => sum + m[metric],0);
  return <div className="studio-charts">
    <section className="studio-panel"><div className="row between wrap"><div><p className="eyebrow">ACTIVITY PULSE · 6 MONTHS</p><h2>ความเคลื่อนไหวล่าสุด</h2></div>
      <label className="chart-select">ข้อมูลที่แสดง<select value={metric} onChange={e => setMetric(e.target.value as typeof metric)}><option value="bookings">คำขอจอง</option><option value="submissions">คำขอลงคอนโด</option></select></label></div>
      <div className="chart-total"><strong>{total.toLocaleString()}</strong><span>รายการใน 6 เดือนล่าสุด · เวลาไทย</span></div>
      <div className="studio-bars" role="img" aria-label={months.map(m => `${m.label}: ${m[metric]} รายการ`).join(", ")}>
        {months.map(m => <div className="studio-bar-column" key={m.label}><span>{m[metric]}</span><div className="studio-bar-track"><div className="studio-bar-fill" style={{ height: `${m[metric] / max * 100}%` }} /></div><small>{m.label}</small></div>)}
      </div>
      {!total && <p className="muted">ยังไม่มีรายการในช่วงเวลานี้</p>}
    </section>
    <section className="studio-panel"><p className="eyebrow">GEOGRAPHIC REACH</p><h2>จังหวัดที่มีโครงการสูงสุด</h2><p className="muted">จำนวนโครงการจริงในแต่ละพื้นที่</p>
      <div className="region-meters">{locations.map((location,index) => <div key={location.label}><div className="row between"><span><small>{String(index+1).padStart(2,"0")}</small> {location.label}</span><strong>{location.count}</strong></div><progress value={location.count} max={Math.max(1,...locations.map(l=>l.count))} aria-label={`${location.label}: ${location.count} โครงการ`} /></div>)}</div>
      {!locations.length && <p className="empty">เพิ่มโครงการเพื่อดูการกระจายตามพื้นที่</p>}
    </section>
  </div>;
}
