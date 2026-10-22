export default function Avatar({ name, avatar, className = "" }: { name: string; avatar?: string | null; className?: string }) {
  return <span className={`account-avatar ${className}`}>
    {/* Stored avatars are sanitized, small WebP data URLs. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {avatar ? <img src={avatar} alt={`รูปโปรไฟล์ของ ${name}`} /> : <span aria-hidden="true">{name.trim().slice(0, 1).toUpperCase()}</span>}
  </span>;
}
