import { zodResolver } from '@hookform/resolvers/zod';
import { Film, UploadCloud, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';

import {
  ALLOWED_VIDEO_EXTENSIONS,
  DEFAULT_DEMO_CATEGORIES,
  MAX_VIDEO_UPLOAD_BYTES,
} from '../data/demo-videos';
import {
  DemoVideo,
  UpdateDemoVideoInput,
  UploadDemoVideoInput,
} from '../types';
import { formatCategoryLabel, formatFileSize } from '../utils/format';

const CUSTOM_CATEGORY_VALUE = '__custom__';

const formSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(160),
  label: z.string().trim().min(1, 'Label is required').max(80),
  category: z.string().trim().min(1, 'Category is required').max(80),
  description: z.string().trim().max(500).optional(),
  sortOrder: z.coerce
    .number()
    .int('Sort order must be an integer')
    .min(0, 'Sort order must be 0 or greater')
    .default(0),
  isActive: z.boolean().default(true),
});

type FormValues = z.infer<typeof formSchema>;

type DemoVideoFormDialogProps = {
  open: boolean;
  editingVideo: DemoVideo | null;
  categories?: string[];
  isSubmitting: boolean;
  uploadProgress: number | null;
  onClose: () => void;
  onUpload: (input: Omit<UploadDemoVideoInput, 'onUploadProgress'>) => void;
  onUpdate: (input: UpdateDemoVideoInput) => void;
};

const isAllowedVideoFile = (file: File): boolean => {
  const lower = file.name.toLowerCase();
  return ALLOWED_VIDEO_EXTENSIONS.some((ext) => lower.endsWith(ext));
};

const titleFromFilename = (filename: string): string => {
  const withoutExt = filename.replace(/\.[^.]+$/, '');
  return withoutExt.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
};

export const DemoVideoFormDialog: React.FC<DemoVideoFormDialogProps> = ({
  open,
  editingVideo,
  categories,
  isSubmitting,
  uploadProgress,
  onClose,
  onUpload,
  onUpdate,
}) => {
  const categoryOptions = Array.from(
    new Set([
      ...(categories && categories.length > 0
        ? categories
        : DEFAULT_DEMO_CATEGORIES),
      ...(editingVideo?.category ? [editingVideo.category] : []),
    ]),
  );
  const isEditing = Boolean(editingVideo);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isCustomCategory, setIsCustomCategory] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: '',
      label: '',
      category: categoryOptions[0] ?? DEFAULT_DEMO_CATEGORIES[0],
      description: '',
      sortOrder: 0,
      isActive: true,
    },
  });

  const watchedCategory = watch('category');

  useEffect(() => {
    if (!open) return;

    setSelectedFile(null);
    setFileError(null);
    setIsDragging(false);
    setIsCustomCategory(false);

    if (editingVideo) {
      reset({
        title: editingVideo.title,
        label: editingVideo.label,
        category: editingVideo.category,
        description: editingVideo.description,
        sortOrder: editingVideo.sortOrder,
        isActive: editingVideo.isActive,
      });
    } else {
      reset({
        title: '',
        label: '',
        category: categoryOptions[0] ?? DEFAULT_DEMO_CATEGORIES[0],
        description: '',
        sortOrder: 0,
        isActive: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingVideo, open, reset]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose, open]);

  if (!open) return null;

  const pickFile = (file: File | null) => {
    if (!file) return;
    if (!isAllowedVideoFile(file)) {
      setFileError(
        `Unsupported file type. Allowed: ${ALLOWED_VIDEO_EXTENSIONS.join(', ')}`,
      );
      return;
    }
    if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
      setFileError(
        `File is too large (${formatFileSize(file.size)}). Max allowed is ${formatFileSize(MAX_VIDEO_UPLOAD_BYTES)}.`,
      );
      return;
    }

    setFileError(null);
    setSelectedFile(file);

    if (!getValues('title').trim()) {
      setValue('title', titleFromFilename(file.name), {
        shouldValidate: true,
      });
    }
  };

  const onSubmit = (values: FormValues) => {
    if (isEditing && editingVideo) {
      onUpdate({
        id: editingVideo.id,
        title: values.title,
        label: values.label,
        category: values.category,
        description: values.description ?? '',
        sortOrder: values.sortOrder,
        isActive: values.isActive,
      });
      return;
    }

    if (!selectedFile) {
      setFileError('Please select a video file to upload.');
      return;
    }

    onUpload({
      file: selectedFile,
      title: values.title,
      label: values.label,
      category: values.category,
      description: values.description ?? '',
      sortOrder: values.sortOrder,
    });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-form-dialog-title"
    >
      <button
        type="button"
        aria-label="Close dialog backdrop"
        disabled={isSubmitting}
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />
      <section className="relative z-10 flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-brand-dark-card">
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-white/10">
          <div>
            <h2
              id="demo-form-dialog-title"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              {isEditing ? 'Edit Demo Video' : 'Upload Demo Video'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {isEditing
                ? 'Update detection label, category, ordering, or visibility.'
                : 'Uploaded videos are compressed automatically in the background.'}
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close dialog"
            className="flex size-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-col gap-4 overflow-y-auto p-5"
        >
          {!isEditing && (
            <div className="space-y-1.5">
              <label
                htmlFor="demo-video-file"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Video File *
              </label>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  pickFile(e.dataTransfer.files?.[0] ?? null);
                }}
                className={cn(
                  'flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-5 text-center transition-colors',
                  isDragging
                    ? 'border-brand-blue bg-brand-blue/5 dark:border-blue-400 dark:bg-blue-400/10'
                    : 'border-slate-300 bg-slate-50 dark:border-white/15 dark:bg-white/[0.03]',
                )}
              >
                {selectedFile ? (
                  <>
                    <Film
                      className="size-6 text-brand-blue dark:text-blue-400"
                      aria-hidden="true"
                    />
                    <p className="max-w-full truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {selectedFile.name}
                    </p>
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {formatFileSize(selectedFile.size)}
                    </p>
                  </>
                ) : (
                  <>
                    <UploadCloud
                      className="size-6 text-slate-400"
                      aria-hidden="true"
                    />
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Drag and drop a video here, or browse from disk
                    </p>
                    <p className="text-[11px] text-slate-400">
                      MP4, MOV, MKV, WEBM • Max{' '}
                      {formatFileSize(MAX_VIDEO_UPLOAD_BYTES)}
                    </p>
                  </>
                )}

                <input
                  id="demo-video-file"
                  ref={fileInputRef}
                  type="file"
                  accept=".mp4,.mov,.mkv,.webm,video/*"
                  disabled={isSubmitting}
                  onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  {selectedFile ? 'Change Video' : 'Choose Video'}
                </button>
              </div>
              {fileError && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {fileError}
                </p>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="demo-video-title"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Title *
              </label>
              <input
                id="demo-video-title"
                type="text"
                disabled={isSubmitting}
                placeholder="e.g., ANPR License Plate"
                {...register('title')}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-1 focus:ring-brand-blue dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
              />
              {errors.title && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {errors.title.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="demo-video-label"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Detection Label *
              </label>
              <input
                id="demo-video-label"
                type="text"
                disabled={isSubmitting}
                placeholder="e.g., ANPR"
                {...register('label')}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-1 focus:ring-brand-blue dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
              />
              {errors.label && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {errors.label.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="demo-video-category"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Category *
              </label>
              <select
                id="demo-video-category"
                disabled={isSubmitting}
                value={
                  isCustomCategory ? CUSTOM_CATEGORY_VALUE : watchedCategory
                }
                onChange={(e) => {
                  const nextValue = e.target.value;
                  if (nextValue === CUSTOM_CATEGORY_VALUE) {
                    setIsCustomCategory(true);
                    setValue('category', '', { shouldValidate: false });
                  } else {
                    setIsCustomCategory(false);
                    setValue('category', nextValue, { shouldValidate: true });
                  }
                }}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-brand-blue focus:outline-none focus:ring-1 focus:ring-brand-blue dark:border-white/10 dark:bg-brand-dark-elevated dark:text-slate-100"
              >
                {categoryOptions.map((category) => (
                  <option key={category} value={category}>
                    {formatCategoryLabel(category)}
                  </option>
                ))}
                <option value={CUSTOM_CATEGORY_VALUE}>
                  + Custom category...
                </option>
              </select>
              {isCustomCategory && (
                <input
                  type="text"
                  aria-label="Custom category name"
                  disabled={isSubmitting}
                  placeholder="Enter custom category..."
                  {...register('category')}
                  className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-1 focus:ring-brand-blue dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
                />
              )}
              {errors.category && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {errors.category.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="demo-video-sort-order"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Sort Order
              </label>
              <input
                id="demo-video-sort-order"
                type="number"
                min={0}
                disabled={isSubmitting}
                {...register('sortOrder')}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-brand-blue focus:outline-none focus:ring-1 focus:ring-brand-blue dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
              />
              {errors.sortOrder && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {errors.sortOrder.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="demo-video-description"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Description
            </label>
            <textarea
              id="demo-video-description"
              rows={3}
              disabled={isSubmitting}
              placeholder="Short summary of what this detection demo showcases..."
              {...register('description')}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-1 focus:ring-brand-blue dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
            />
          </div>

          {isEditing && (
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                disabled={isSubmitting}
                {...register('isActive')}
                className="size-4 rounded border-slate-300 text-brand-blue focus:ring-brand-blue"
              />
              Active (visible in demo gallery)
            </label>
          )}

          {!isEditing && isSubmitting && uploadProgress !== null && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>
                  {uploadProgress < 100
                    ? 'Uploading video...'
                    : 'Finalizing & queuing compression...'}
                </span>
                <span className="font-mono">{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-brand-blue transition-[width] duration-150 dark:bg-blue-400"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <footer className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-white/10">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? isEditing
                  ? 'Saving...'
                  : 'Uploading...'
                : isEditing
                  ? 'Save Changes'
                  : 'Upload & Compress'}
            </Button>
          </footer>
        </form>
      </section>
    </div>,
    document.body,
  );
};
