import { Suspense } from "react";
import AuthForm from "@/components/account/AuthForm";
import { Header } from "@/components/Header";
export const metadata = { title: "Sign in" };
export default function Login() {
  return (
    <><Header /><Suspense>
      <AuthForm />
    </Suspense></>
  );
}
