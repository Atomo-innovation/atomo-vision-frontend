export type DemoPlaybackMode = 'auto' | 'hover';

export type DemoViewMode = 'grid' | 'table';

export type DemoVideoStatus = 'processing' | 'ready' | 'failed';

export type DemoVideo = {
  id: string;
  title: string;
  label: string;
  category: string;
  description: string;
  status: DemoVideoStatus;
  errorMessage: string | null;
  originalFilename: string | null;
  posterUrl: string | null;
  previewUrl: string | null;
  fullVideoUrl: string | null;
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  originalSizeBytes: number | null;
  compressedSizeBytes: number | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
};

export type DemoVideoListParams = {
  category?: string;
  search?: string;
};

export type UploadDemoVideoInput = {
  file: File;
  title: string;
  label: string;
  category: string;
  description?: string;
  sortOrder?: number;
  onUploadProgress?: (percent: number) => void;
};

export type UpdateDemoVideoInput = {
  id: string;
  title?: string;
  label?: string;
  category?: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
};
