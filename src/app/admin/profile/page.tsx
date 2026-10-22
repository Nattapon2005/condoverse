import { requireAdminPage } from "@/lib/auth";
import ProfileEditor from "@/components/account/ProfileEditor";

export default async function AdminProfilePage() {
  const user = await requireAdminPage();
  return <section className="admin-profile-page"><p className="eyebrow">YOUR ACCOUNT / PROFILE</p><h1>My profile</h1><p className="profile-page-description">จัดการรูปโปรไฟล์และข้อมูลติดต่อของผู้ดูแลระบบ</p><ProfileEditor user={user} /></section>;
}
