import React from "react";
import SessionGuard from "@/components/SessionGuard";
import MainLayout from "@/layouts/mainlayout/MainLayout";
import type { UserRole } from "@/utils/authSession";

const STAFF_ROLES: UserRole[] = ["Admin", "Manager", "Worker"];

export default function DashboardRoutesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SessionGuard role={STAFF_ROLES}>
      <MainLayout>{children}</MainLayout>
    </SessionGuard>
  );
}
