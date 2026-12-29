import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { AdminLoginForm } from "@/components/admin/login-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCurrentAdmin } from "@/lib/auth";

export const instant = false;

export const metadata: Metadata = {
  title: "Admin Sign In",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  await connection();
  const admin = await getCurrentAdmin();
  if (admin) {
    redirect("/admin");
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div className="animate-fade-in w-full max-w-sm space-y-6">
        <div className="flex justify-center">
          <img
            src="/ramada-logo.png"
            alt="Ramada by Wyndham"
            className="h-9 w-auto object-contain"
          />
        </div>
        <Card className="rounded-3xl bg-card py-7 shadow-warm-lg ring-0">
          <CardHeader className="gap-1.5 px-6 sm:px-7">
            <CardTitle className="text-2xl font-semibold tracking-tight text-heading">
              Admin sign in
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Talent Bridge Ethiopia · Ramada NYE 2026
            </CardDescription>
          </CardHeader>
          <CardContent className="px-6 sm:px-7">
            <AdminLoginForm />
          </CardContent>
        </Card>
        <p className="text-center text-xs text-muted-foreground">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-medium transition-colors hover:text-heading"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Back to event page
          </Link>
        </p>
      </div>
    </main>
  );
}
