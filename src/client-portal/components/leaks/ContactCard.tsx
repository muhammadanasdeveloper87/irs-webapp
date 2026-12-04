"use client";

import React from "react";
import ActionButton from "@/client-portal/components/actionButton";
import NoticeCards from "@/client-portal/components/card/NoticeCards";

export default function ContactCard({ reference }: { reference: string }) {
  const handleContact = () => {
    // TODO: connect your contact page, email or modal here
    console.log("Contact IRS about", reference);
  };

  return (
    <NoticeCards
      title="Questions about this leak?"
      description="Quote the reference number when you contact IRS."
    >
      {/* "!" makes these win over ActionButton's own default styles */}
      <ActionButton
        type="button"
        label="Contact IRS"
        onClick={handleContact}
        className="!mt-3 !flex !h-11 !w-full !cursor-pointer !items-center !justify-center !rounded-[14px] !border-0 !bg-[#1a9fe0] !bg-none !text-sm !font-bold !text-white !shadow-[0_6px_16px_rgba(15,90,140,0.14)] hover:!bg-[#0e8ccc]"
      />
    </NoticeCards>
  );
}
