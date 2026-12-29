import React, { useEffect, useState } from 'react';

import { api } from '@/lib/api-client';

type DetectionEventMediaProps = {
  eventId: string;
  src?: string | null;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  bbox?: number[] | null;
  /**
   * The event's media list when the caller already loaded it (the detail
   * modal also shows its crops). The main frame is then the snapshot item.
   * Left out, the list is fetched here and its first item is shown.
   */
  media?: DetectionEventMediaItem[];
};

type DetectionEventMediaItem = {
  presigned_url?: string | null;
  media_type?: string;
};

export const DetectionEventMedia: React.FC<DetectionEventMediaProps> = ({
  eventId,
  alt,
  className,
  loading = 'lazy',
  bbox,
  media: providedMedia,
}) => {
  const [mediaSrc, setMediaSrc] = useState<string | null>(null);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (providedMedia === undefined) return;
    const snapshot =
      providedMedia.find((item) => item.media_type === 'snapshot') ??
      providedMedia[0];
    setMediaSrc(snapshot?.presigned_url ?? null);
  }, [providedMedia]);

  useEffect(() => {
    if (providedMedia !== undefined) return;
    let cancelled = false;

    void api
      .get<DetectionEventMediaItem[]>(
        `/detection-events/${encodeURIComponent(eventId)}/media`,
      )
      .then((response) => {
        if (cancelled) return;
        const media = Array.isArray(response) ? response[0] : undefined;
        setMediaSrc(media?.presigned_url ?? null);
      })
      .catch(() => {
        if (!cancelled) setMediaSrc(null);
      });

    return () => {
      cancelled = true;
    };
  }, [eventId, providedMedia]);

  if (!mediaSrc) return null;

  return (
    <div className="relative flex h-full w-full items-center justify-center">
      <img
        src={mediaSrc}
        alt={alt}
        className={className}
        loading={loading}
        onLoad={(event) =>
          setImageSize({
            width: event.currentTarget.naturalWidth,
            height: event.currentTarget.naturalHeight,
          })
        }
        onError={() => setMediaSrc(null)}
      />
      {bbox &&
        bbox.length >= 4 &&
        imageSize.width > 0 &&
        imageSize.height > 0 && (
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox={`0 0 ${imageSize.width} ${imageSize.height}`}
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
          >
            <rect
              x={Number(bbox[0])}
              y={Number(bbox[1])}
              width={Math.max(0, Number(bbox[2]) - Number(bbox[0]))}
              height={Math.max(0, Number(bbox[3]) - Number(bbox[1]))}
              fill="none"
              stroke="#2563eb"
              strokeWidth={Math.max(3, imageSize.width / 500)}
            />
          </svg>
        )}
    </div>
  );
};
