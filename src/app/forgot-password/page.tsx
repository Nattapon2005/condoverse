import { Suspense } from "react";
import ForgotPasswordForm from "@/components/account/ForgotPasswordForm";
import { Header } from "@/components/Header";
import "@/components/account/account.css";
import "@/components/account/auth-experience.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "ลืมรหัสผ่าน | CondoVerse" };

export default function ForgotPasswordPage() {
  return (
    <>
      <Header />
      <Suspense>
        <ForgotPasswordForm />
      </Suspense>
    </>
  );
}
