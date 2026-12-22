import React from 'react';
import Card from '@/client-portal/components/card/Card';
import SafeImage from '@/client-portal/components/buildings/SafeImage';
import type { ClientRoofingPmPhoto } from '@/services/client-portal.service';

export default function PhotoGallery({
  photos,
  total,
  reference,
}: {
  photos: ClientRoofingPmPhoto[];
  total: number;
  reference: string;
}) {
  return (
    <Card className="p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-extrabold leading-[23px] text-[#12202b]">
          Inspection photos
        </h2>
        <span className="rounded-full bg-[#e5f5fc] px-2.5 text-xs font-bold leading-[23px] text-[#0b86c9]">
          {total} {total === 1 ? 'photo' : 'photos'}
        </span>
      </div>

      {photos.length === 0 ? (
        <p className="mt-3 text-[13px] text-[#6b7a8a]">
          No inspection photos were attached to this Roofing PM record.
        </p>
      ) : (
        <ul className="mt-[18px] grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-3">
          {photos.map((photo, index) => (
            <li key={photo.id} className="min-w-0 sm:w-28">
              <SafeImage
                src={photo.url || ''}
                alt={`Inspection photo ${index + 1} for ${reference}: ${photo.filename}`}
                className="h-24 !rounded-[14px]"
              />
              <p className="mt-1 truncate text-[10px] text-[#6b7a8a]" title={photo.filename}>
                {photo.filename}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
