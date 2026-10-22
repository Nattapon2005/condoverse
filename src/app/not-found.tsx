import Link from "next/link";
export default function NotFound() {
  return (
    <main className="shell page-section system-state">
      <span className="eyebrow">404 · CONDOVERSE</span>
      <h1>A different direction.</h1>
      <p className="muted">
        This residence is no longer available, or the page has moved.
      </p>
      <Link className="btn" href="/explore">
        Explore residences
      </Link>
    </main>
  );
}
