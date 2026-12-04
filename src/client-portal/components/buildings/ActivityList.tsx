import React from "react";
import type { BuildingActivity } from "@/client-portal/data/buildings";

export default function ActivityList({ items }: { items: BuildingActivity[] }) {
  return (
    <section>
      <h2 className="text-base font-extrabold leading-[22px] text-[#12202b]">
        Recent activity
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-[13px] text-[#647482]">No recent activity.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex min-h-[60px] items-center gap-3 rounded-2xl bg-[#f3f7fa] px-3 py-2.5"
            >
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[#e0f1fb]">
                <span className="size-4 rounded-[5px] bg-[#6fc0ea]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold leading-[18px] text-[#12202b]">
                  {item.id} · {item.type}
                </p>
                <p className="text-xs leading-4 text-[#647482]">
                  {item.section} · {item.status}
                </p>
              </div>
              <span className="shrink-0 text-xs text-[#6f7f8c]">{item.date}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
