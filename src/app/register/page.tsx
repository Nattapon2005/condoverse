import { Suspense } from "react";
import AuthForm from "@/components/account/AuthForm";
import { Header } from "@/components/Header";
export const metadata = { title: "Create an account" };
export default function Register() {
  return (
    <><Header /><Suspense>
      <AuthForm registering />
    </Suspense></>
  );
}
