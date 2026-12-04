"use client";

import React, { useState } from "react";
import SafeImage from "./SafeImage";

export interface RoofImageProps {
  src: string;
  buildingName: string;
  sections: string[];
}

export default function RoofImage({ src, buildingName, sections }: RoofImageProps) {
  const [selected, setSelected] = useState(sections[0]);

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="text-base font-extrabold leading-[22px] text-[#12202b]">
          Labeled roof image
        </h2>
        <p className="text-xs text-[#7d8c99]">Fallback shown if image is missing</p>
      </div>

      <div className="relative mt-3.5">
        <SafeImage
          src={src}
          alt={`Roof of ${buildingName}`}
          className="h-[220px] sm:h-[340px]"
        />
        <div className="absolute inset-x-3 bottom-3 flex flex-wrap gap-2 sm:inset-x-4 sm:bottom-4">
          {sections.map((section) => (
            <button
              key={section}
              type="button"
              aria-pressed={selected === section}
              onClick={() => setSelected(section)}
              className={`h-6 cursor-pointer rounded-full px-2.5 text-xs font-bold shadow-sm ${
                selected === section
                  ? "bg-[#0e90d2] text-white"
                  : "bg-white text-[#00619a]"
              }`}
            >
              {section}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
