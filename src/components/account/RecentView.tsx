"use client";
import { useEffect } from "react";
export default function RecentView({
  projectId,
  roomId,
}: {
  projectId?: string;
  roomId?: string;
}) {
  useEffect(() => {
    fetch("/api/account/recent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, roomId }),
    }).catch(() => {});
  }, [projectId, roomId]);
  return null;
}
