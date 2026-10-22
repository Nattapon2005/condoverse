export function safeAccountPath(value?: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u0020\u007f]/.test(value)) return null;
  const pathname = value.split(/[?#]/)[0];
  if (["/account", "/login", "/register"].includes(pathname.replace(/\/$/, ""))) return null;
  return value;
}

export function accountDestination(role: string, requested?: string | null) {
  const path = safeAccountPath(requested);
  if (!path) return role === "ADMIN" ? "/admin" : "/my-space";
  const pathname = path.split(/[?#]/)[0];
  if (role !== "ADMIN" && (pathname === "/admin" || pathname.startsWith("/admin/"))) return "/my-space";
  return path;
}
