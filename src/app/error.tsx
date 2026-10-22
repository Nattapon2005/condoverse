"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="shell page-section system-state">
      <span className="eyebrow">CONDOVERSE</span>
      <h1>A brief intermission.</h1>
      <p className="muted">
        This view is temporarily unavailable. Your saved information is safe.
      </p>
      <div className="row">
        <button className="btn" onClick={reset}>
          Try again
        </button>
        <Link className="btn light" href="/">
          Back to Earth
        </Link>
      </div>
    </main>
  );
}
