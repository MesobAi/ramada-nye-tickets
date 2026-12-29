import type { Metadata } from "next";
import { connection } from "next/server";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { getAdminDashboardData } from "@/lib/admin-data";
import { requireAdminPage } from "@/lib/auth";

export const instant = false;

export const metadata: Metadata = {
  title: "Admin Dashboard",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  await connection();
  const admin = await requireAdminPage();
  const data = await getAdminDashboardData();

  return <AdminDashboard admin={admin} initialData={data} />;
}