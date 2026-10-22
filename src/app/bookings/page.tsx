import MemberPage from "@/components/account/MemberPage";
export const dynamic = "force-dynamic";
export const metadata = { title: "การจองของฉัน | CondoVerse" };
export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ confirmed?: string }> }) {
  return <MemberPage section="bookings" confirmed={(await searchParams).confirmed} />;
}
