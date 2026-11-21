import { Suspense } from "react";
import AuthForm from "@/components/account/AuthForm";
import { Header } from "@/components/Header";
import { isGoogleOAuthConfigured } from "@/lib/auth";
export const dynamic = "force-dynamic";
export const metadata = { title: "Create an account" };
export default function Register() {
  return (
    <><Header /><Suspense>
      <AuthForm registering googleEnabled={isGoogleOAuthConfigured()} />
    </Suspense></>
  );
}
