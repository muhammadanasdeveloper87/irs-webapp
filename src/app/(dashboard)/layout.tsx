import React from "react";
import SessionGuard from "@/components/SessionGuard";
import MainLayout from "@/layouts/mainlayout/MainLayout";

export default function DashboardRoutesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SessionGuard role="Admin">
      <MainLayout>{children}</MainLayout>
    </SessionGuard>
  );
}
