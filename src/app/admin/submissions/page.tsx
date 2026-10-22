import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { db } from "@/lib/db";
import { fullAddress } from "@/lib/submissions";
import SubmissionReview from "@/components/admin/SubmissionReview";
import { projectDetails } from "@/components/admin/detail-fields";

export default async function SubmissionsPage() {
  await requireAdminPage();
  const submissions = await db.condoSubmission.findMany({
    include: { owner: { select: { name: true, email: true } } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
  });
  return <>
    <div className="admin-page-heading"><div>
      <p className="eyebrow">PROPERTY PARTNERS</p>
      <h1>Condo submissions</h1>
      <p className="muted">Review submitted addresses and map positions. Approved properties become unpublished project drafts.</p>
    </div></div>
    <div className="submission-list">
      {submissions.map((item) => <article className="submission-card" key={item.id}>
        <div className="row between wrap"><div>
          <span className={`badge ${item.status}`}>{item.status}</span>
          <h2>{item.projectName}</h2>
          <p className="muted">Submitted by {item.owner.name} ({item.owner.email}) · {item.createdAt.toLocaleDateString("en-GB")}</p>
        </div>{item.projectId && <Link className="btn light" href={`/admin/projects?edit=${encodeURIComponent(item.projectId)}`}>Edit project draft</Link>}</div>
        <p>{item.description || "No description supplied."}</p>
        <dl className="submission-details">
          <div><dt>Address</dt><dd>{fullAddress(item)}</dd></div>
          <div><dt>Contact</dt><dd>{item.contactName} · {item.contactPhone}</dd></div>
          <div><dt>Starting price</dt><dd>฿{Number(item.startingPrice).toLocaleString("en-US")}</dd></div>
          <div><dt>Map position</dt><dd>{item.latitude === null || item.longitude === null ? "Not selected" : <><a target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${item.latitude}&mlon=${item.longitude}#map=18/${item.latitude}/${item.longitude}`}>{item.latitude.toFixed(6)}, {item.longitude.toFixed(6)} · View map</a></>}</dd></div>
        </dl>
        {item.reviewNote && <p className="notice">Review note: {item.reviewNote}</p>}
        {item.details && <details><summary>รายละเอียดโครงการและเงื่อนไขเพิ่มเติม</summary><dl className="submission-details">{projectDetails.filter(field => field.key !== "publicContactFields").map(field => { const value = (item.details as Record<string,unknown>)[field.key]; return value == null || value === "" ? null : <div key={field.key}><dt>{field.label}</dt><dd>{String(value)}</dd></div>; })}</dl></details>}
        <p><Link href={`/admin/history?entity=submissions&recordId=${item.id}`}>ประวัติคำขอนี้</Link></p>
        {item.status === "PENDING" && <SubmissionReview id={item.id} hasCoordinates={item.latitude !== null && item.longitude !== null} />}
      </article>)}
      {!submissions.length && <div className="empty">No condo submissions yet.</div>}
    </div>
  </>;
}
