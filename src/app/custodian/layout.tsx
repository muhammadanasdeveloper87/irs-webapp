import React from "react";
import SessionGuard from "@/components/SessionGuard";
import CustodianPortalLayout from "@/custodian-portal/layouts/CustodianPortalLayout";

export default function CustodianLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SessionGuard role="custodian">
      <CustodianPortalLayout>{children}</CustodianPortalLayout>
    </SessionGuard>
  );
}
