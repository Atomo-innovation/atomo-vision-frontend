import React, { useEffect, useState } from 'react';

import { api } from '@/lib/api-client';

type DetectionEventMediaProps = {
  eventId: string;
  src?: string | null;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
};

type DetectionEventMediaItem = {
  presigned_url?: string | null;
};

export const DetectionEventMedia: React.FC<DetectionEventMediaProps> = ({
  eventId,
  alt,
  className,
  loading = 'lazy',
}) => {
  const [mediaSrc, setMediaSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void api
      .get<DetectionEventMediaItem[]>(
        \`/v1/detection-events/\${encodeURIComponent(eventId)}/media\`,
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
  }, [eventId]);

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
