"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, LoaderCircle, Save, UserRound } from "lucide-react";
import Avatar from "./Avatar";

export type ProfileUser = { name: string; email: string; phone: string | null; avatar: string | null; role: string };
export default function ProfileEditor({ user }: { user: ProfileUser }) {
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [savedPhoto, setSavedPhoto] = useState<{ avatar: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const avatar = savedPhoto ? savedPhoto.avatar : user.avatar;
  async function savePhoto(file: File | null) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setUploading(true); setError(""); setMessage("");
    if (file) setPreview(URL.createObjectURL(file));
    const data = new FormData();
    if (file) data.set("avatar", file);
    else data.set("removeAvatar", "true");
    try {
      const response = await fetch("/api/account/profile", { method: "PATCH", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่");
      setSavedPhoto({ avatar: result.avatar });
      setMessage(file ? "อัปเดตรูปโปรไฟล์เรียบร้อยแล้ว" : "นำรูปโปรไฟล์ออกแล้ว");
      router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่"); }
    finally { setPreview(null); if (input.current) input.current.value = ""; lock.current = false; setBusy(false); setUploading(false); }
  }
  return <form className="profile-editor" onSubmit={async event => {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(""); setMessage("");
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/account/profile", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "ไม่สามารถบันทึกได้");
      setMessage("บันทึกโปรไฟล์เรียบร้อยแล้ว"); router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "ไม่สามารถบันทึกได้ กรุณาลองใหม่"); }
    finally { lock.current = false; setBusy(false); }
  }}>
    <div className="profile-editor-heading"><UserRound size={20} /><div><h2>แก้ไขโปรไฟล์</h2><p>ให้พื้นที่นี้เป็นตัวคุณ ด้วยรูปและข้อมูลที่อัปเดตเสมอ</p></div></div>
    {uploading && <p className="profile-feedback" role="status"><LoaderCircle className="profile-spinner" size={18} />กำลังอัปเดตรูปโปรไฟล์…</p>}
    {error && <p className="profile-feedback profile-feedback-error" role="alert">{error}</p>}
    {message && <p className="profile-feedback" role="status"><CheckCircle2 size={18} />{message}</p>}
    <fieldset disabled={busy}>
      <div className="profile-photo-editor">
        <button type="button" className="profile-photo-button" onClick={() => input.current?.click()} aria-label="เปลี่ยนรูปโปรไฟล์">
          <Avatar name={user.name} avatar={preview || avatar} />
          <span className="profile-camera"><Camera size={18} /></span>
        </button>
        <div><strong>รูปโปรไฟล์ของคุณ</strong><p>JPG, PNG หรือ WebP ไม่เกิน 5 MB<br />เลือกรูปแล้วอัปโหลดและบันทึกให้อัตโนมัติ</p><div className="profile-photo-actions"><button type="button" onClick={() => input.current?.click()}>เลือกรูปใหม่</button>{avatar && <button type="button" onClick={() => void savePhoto(null)}>นำรูปออก</button>}</div></div>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={event => {
          const selected = event.target.files?.[0];
          if (!selected) return;
          if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type) || selected.size > 5 * 1024 * 1024) { setError("เลือกรูป JPG, PNG หรือ WebP ขนาดไม่เกิน 5 MB"); event.target.value = ""; return; }
          void savePhoto(selected);
        }} />
      </div>
      <div className="profile-fields">
        <label htmlFor={`${id}-name`}>ชื่อที่แสดง<input id={`${id}-name`} name="name" defaultValue={user.name} autoComplete="name" minLength={2} maxLength={100} required /></label>
        <label htmlFor={`${id}-phone`}>เบอร์โทรศัพท์<input id={`${id}-phone`} name="phone" type="tel" defaultValue={user.phone || ""} autoComplete="tel" maxLength={30} placeholder="เพิ่มเบอร์โทรศัพท์" /></label>
        <label className="profile-email" htmlFor={`${id}-email`}>อีเมลบัญชี<input id={`${id}-email`} type="email" value={user.email} readOnly /><small>อีเมลที่ใช้เข้าสู่ระบบ • {user.role === "ADMIN" ? "Administrator" : "Member"}</small></label>
      </div>
      <div className="profile-save-row"><span>กดบันทึกเพื่ออัปเดตชื่อและเบอร์โทรศัพท์</span><button className="profile-save" type="submit">{busy ? <LoaderCircle className="profile-spinner" size={18} /> : <Save size={18} />}{busy ? "กำลังบันทึก…" : "บันทึกการเปลี่ยนแปลง"}</button></div>
    </fieldset>
  </form>;
}
