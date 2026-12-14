import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/admin-app";

export const metadata: Metadata = {
  title: "Review panel — Vyro Tournament",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminApp />;
}
