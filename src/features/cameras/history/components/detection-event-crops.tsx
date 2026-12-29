import React, { useMemo, useState } from 'react';

import type { DetectionEventMediaDto } from '../api/detection-types';

type DetectionEventCropsProps = {
  media: DetectionEventMediaDto[];
  /** The opened row's object: its crop is shown first and highlighted. */
  objectId?: string | null;
};

/** frame_<run>_<id>_3.png -> 3; crops without the suffix sort last. */
const cropIndex = (item: DetectionEventMediaDto): number => {
  const match = /_(\d+)\.[a-z0-9]+$/i.exec(item.storage_path || '');
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
};

/** The vehicle crops (frame_..._1.png, _2.png, ...) of an event's frame. */
export const DetectionEventCrops: React.FC<DetectionEventCropsProps> = ({
  media,
  objectId,
}) => {
  const [failed, setFailed] = useState<Set<string>>(() => new Set());

  const crops = useMemo(() => {
    const vehicleCrops = media
      .filter(
        (item) => item.media_type === 'vehicle_crop' && item.presigned_url,
      )
      .sort((a, b) => cropIndex(a) - cropIndex(b));
    const own = vehicleCrops.filter(
      (item) => objectId && item.detection_object_id === objectId,
    );
    const others = vehicleCrops.filter((item) => !own.includes(item));
    return [...own, ...others];
  }, [media, objectId]);

  const visible = crops.filter(
    (item) => !failed.has(String(item.presigned_url)),
  );
  if (visible.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        Vehicle crops ({visible.length})
      </p>
      <ul className="grid max-h-[60vh] grid-cols-3 gap-2 overflow-y-auto pr-1 lg:grid-cols-1">
        {visible.map((item, index) => {
          const isOwn = Boolean(
            objectId && item.detection_object_id === objectId,
          );
          const url = String(item.presigned_url);
          return (
            <li key={item.event_media_id || url}>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                title="Open full size"
                className={`relative block overflow-hidden rounded-lg border bg-slate-100 dark:bg-slate-950 ${
                  isOwn
                    ? 'border-2 border-[#1b55f5]'
                    : 'border-slate-200 dark:border-white/10'
                }`}
              >
                <img
                  src={url}
                  alt={isOwn ? 'This vehicle' : `Vehicle crop ${index + 1}`}
                  loading="lazy"
                  className="mx-auto h-28 w-full object-contain"
                  onError={() =>
                    setFailed((current) => new Set(current).add(url))
                  }
                />
                {isOwn && (
                  <span className="absolute left-1 top-1 rounded bg-[#1b55f5] px-1.5 py-0.5 text-[10px] font-bold text-white">
                    This vehicle
                  </span>
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
