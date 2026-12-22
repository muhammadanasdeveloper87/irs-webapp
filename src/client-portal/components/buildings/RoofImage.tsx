import React from "react";
import { FiImage } from "react-icons/fi";

export default function RoofImage({
  buildingName,
  sections,
}: {
  buildingName: string;
  sections: string[];
}) {
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="text-base font-extrabold leading-[22px] text-[#12202b]">
          Roof plan
        </h2>
        <p className="text-xs text-[#7d8c99]">Building image</p>
      </div>

      <div
        role="img"
        aria-label={`Roof plan image not available for ${buildingName}`}
        className="mt-3.5 flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#c8dce9] bg-[#f3f8fc] p-6 text-center sm:min-h-[300px]"
      >
        <FiImage className="size-9 text-[#76a9ca]" aria-hidden />
        <p className="mt-3 text-sm font-bold text-[#334f65]">
          Roof plan image not available
        </p>
        <p className="mt-1 max-w-sm text-xs leading-5 text-[#718697]">
          A roof plan image has not been uploaded for this building.
        </p>

        {sections.length > 0 && (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {sections.map((section) => (
              <span
                key={section}
                className="rounded-full bg-[#e0f1fb] px-3 py-1 text-xs font-bold text-[#176ba8]"
              >
                {section}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
