import React from "react";
import Card from "@/client-portal/components/card/Card";
import type { LeakStatus } from "@/client-portal/data/leaks";

const STEPS = ["Reported", "In Progress", "Completed"];

const DONE = { bar: "bg-[#22b56c]", text: "text-[#22b56c]" };
const CURRENT = { bar: "bg-[#ffd27a]", text: "text-[#ffd27a]" };
const PENDING = { bar: "bg-[#9aa7b1]", text: "text-[#9aa7b1]" };

function stepStyle(index: number, status: LeakStatus) {
  if (status === "Completed" || index === 0) return DONE;
  if (status === "In Progress" && index === 1) return CURRENT;
  return PENDING;
}

export default function LeakProgress({ status }: { status: LeakStatus }) {
  return (
    <Card className="!rounded-2xl px-2.5 pb-7 pt-[29px]">
      <ol aria-label={`Leak progress: ${status}`} className="grid grid-cols-3 gap-2.5">
        {STEPS.map((step, index) => {
          const style = stepStyle(index, status);
          return (
            <li key={step}>
              <div className={`h-1.5 rounded-full ${style.bar}`} />
              <p className={`mt-2 text-xs font-bold leading-4 ${style.text}`}>{step}</p>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
