import type { ProjectData, RoomData } from "@/lib/types";
import { money, pretty } from "@/lib/format";
export default function PropertyFacts({ project, room }: { project?: ProjectData; room?: RoomData }) {
  const source = room || project;
  if (!source) return null;
  const rows: [string, unknown][] = [
    ["ประเภทประกาศ", source.listingType === "RENT" ? "ให้เช่า" : source.listingType === "BOTH" ? "ขาย / ให้เช่า" : "ขาย"],
    ["ค่าเช่ารายเดือน", source.rentalPrice != null ? `${money(source.rentalPrice)} / เดือน` : null],
    ["ค่าส่วนกลาง", source.commonFee != null ? `${money(source.commonFee)} / ตร.ม. / เดือน` : null],
    ["เงินประกัน", source.depositMonths != null ? `${source.depositMonths} เดือน` : null],
    ["สัญญาเช่าขั้นต่ำ", source.minimumLeaseMonths != null ? `${source.minimumLeaseMonths} เดือน` : null],
    ["พร้อมเข้าอยู่", source.availableFrom?.slice(0,10)],
    ...(project ? [["ผู้พัฒนา",project.developer],["ปีสร้างเสร็จ (ค.ศ.)",project.completionYear],["อาคาร",project.totalBuildings],["ชั้นสูงสุด",project.totalFloors],["ยูนิต",project.totalUnits],["สถานะก่อสร้าง",project.constructionStatus && pretty(project.constructionStatus)],["กรรมสิทธิ์",project.tenure && pretty(project.tenure)],["ผู้ติดต่อ",project.contactName],["โทรศัพท์",project.contactPhone],["อีเมล",project.contactEmail],["LINE",project.contactLine]] as [string,unknown][] : []),
    ...(room ? [["เฟอร์นิเจอร์",room.furnishing && pretty(room.furnishing)],["พื้นที่ระเบียง (ตร.ม.)",room.balconySqm],["ที่จอดรถ",room.parkingSpaces]] as [string,unknown][] : []),
  ];
  return <section className="property-facts" aria-label="รายละเอียดและเงื่อนไข"><h2>รายละเอียดและเงื่อนไข</h2><dl>{rows.filter(([,v])=>v!=null&&v!=="").map(([label,value])=><div key={label}><dt>{label}</dt><dd>{String(value)}</dd></div>)}</dl></section>;
}
