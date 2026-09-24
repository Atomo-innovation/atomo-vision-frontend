import React, { useEffect, useState } from 'react';

import { api } from '@/lib/api-client';

type DetectionEventMediaProps = {
  eventId: string;
  src?: string | null;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
};

export const DetectionEventMedia: React.FC<DetectionEventMediaProps> = ({
  eventId,
  src,
  alt,
  className,
  loading = 'lazy',
}) => {
  const [mediaSrc, setMediaSrc] = useState<string | null>(
    typeof src === 'string' && src.length > 0 ? src : null,
  );

  useEffect(() => {
    if (src) {
      setMediaSrc(src);
      return;
    }

    let objectUrl: string | null = null;
    let cancelled = false;

    void api
      .get<Blob>(`/v1/detection-events/${encodeURIComponent(eventId)}/media`, {
        responseType: 'blob',
      })
      .then((blob) => {
        if (cancelled || !blob) return;
        objectUrl = URL.createObjectURL(blob.data);
        setMediaSrc(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setMediaSrc(null);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [eventId, src]);

  if (!mediaSrc) return null;

  return (
    <img
      src={mediaSrc}
      alt={alt}
      className={className}
      loading={loading}
      onError={() => setMediaSrc(null)}
    />
  );
};
