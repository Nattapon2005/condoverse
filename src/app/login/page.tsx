import { Suspense } from "react";
import AuthForm from "@/components/account/AuthForm";
import { Header } from "@/components/Header";
import { isGoogleOAuthConfigured } from "@/lib/auth";
export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };
export default function Login() {
  return (
    <><Header /><Suspense>
      <AuthForm googleEnabled={isGoogleOAuthConfigured()} />
    </Suspense></>
  );
}
