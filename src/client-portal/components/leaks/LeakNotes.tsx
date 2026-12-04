import React from "react";
import Card from "@/client-portal/components/card/Card";
import type { LeakNote } from "@/client-portal/data/leaks";

const DOTS: Record<LeakNote["tone"], string> = {
  crew: "bg-[#f5a623]",
  irs: "bg-[#0e90d2]",
  system: "bg-[#6b7a8a]",
};

export default function LeakNotes({ notes }: { notes: LeakNote[] }) {
  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-base font-extrabold leading-[22px] text-[#12202b]">
        Notes &amp; progress
      </h2>
      <ol className="mt-[13px] space-y-[15px]">
        {notes.map((note, index) => (
          <li key={index} className="flex gap-3.5">
            <span aria-hidden className={`mt-0.5 size-3 shrink-0 rounded-full ${DOTS[note.tone]}`} />
            <div className="min-w-0">
              <p className="text-xs font-semibold leading-4 text-[#6b7a8a]">
                {note.author} · {note.date}
              </p>
              <p className="mt-1 text-sm font-semibold leading-5 text-[#12202b]">{note.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
