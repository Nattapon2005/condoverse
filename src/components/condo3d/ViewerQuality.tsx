"use client";
import { useSyncExternalStore } from "react";
const eventName = "condoverse-quality";
function subscribe(callback: () => void) {
  window.addEventListener(eventName, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(eventName, callback);
    window.removeEventListener("storage", callback);
  };
}
function snapshot() {
  try { return localStorage.getItem(eventName) === "light"; } catch { return false; }
}
export function useLightQuality() {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
export function ViewerQuality() {
  const light = useLightQuality();
  return <button type="button" className="btn light" aria-pressed={light} onClick={() => {
    try { localStorage.setItem(eventName, light ? "standard" : "light"); } catch { return; }
    window.dispatchEvent(new Event(eventName));
  }} title="Reduce rendering resolution for smoother interaction. Download size stays the same.">Light graphics</button>;
}
