"use client";
import { useEffect } from "react";

export default function ProjectViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    fetch(`/api/projects/${encodeURIComponent(slug)}/view`, { method: "POST" }).catch(() => {});
  }, [slug]);
  return null;
}

