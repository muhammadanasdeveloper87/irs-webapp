import React from "react";
import SessionGuard from "@/components/SessionGuard";
import ClientPortalLayout from "@/client-portal/layouts/ClientPortalLayout";

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SessionGuard role="client">
      <ClientPortalLayout>{children}</ClientPortalLayout>
    </SessionGuard>
  );
}
