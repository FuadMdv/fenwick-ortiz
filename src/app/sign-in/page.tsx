import { Files } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/sign-in/SignInForm";
import { isDemo } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

/** Staff and clients sign in here, and the layouts send each to their own side. The demo has no accounts. */
export default function SignInPage() {
  if (isDemo()) redirect("/");
  return <SignInForm company="Fenwick & Ortiz" mark={<Files />} home="/" />;
}
