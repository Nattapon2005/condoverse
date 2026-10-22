import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { accountDestination, safeAccountPath } from "@/lib/account-navigation";

export default async function AccountEntry({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const requested = safeAccountPath((await searchParams).next);
  const user = await currentUser();
  if (!user) redirect(`/login${requested ? `?callbackUrl=${encodeURIComponent(requested)}` : ""}`);
  redirect(accountDestination(user.role, requested));
}
