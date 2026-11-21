import { Suspense } from "react";
import ResetPasswordForm from "@/components/account/ResetPasswordForm";
import { Header } from "@/components/Header";
import "@/components/account/account.css";
import "@/components/account/auth-experience.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "ตั้งรหัสผ่านใหม่ | CondoVerse" };

export default function ResetPasswordPage() {
  return (
    <>
      <Header />
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </>
  );
}
