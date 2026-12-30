import { useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Film,
  LayoutGrid,
  Loader2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  Table2,
  Upload,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { Spinner } from '@/components/ui/spinner';
import { useDebounce } from '@/hooks/use-debounce';
import { useUser } from '@/lib/auth';
import { queryKeys } from '@/services/query-keys';
import { cn } from '@/utils/cn';

import { useDeleteDemoVideo } from '../api/delete-demo-video';
import { useDemoVideoCategories } from '../api/get-demo-video-categories';
import { useDemoVideos } from '../api/get-demo-videos';
import { updateDemoVideo, useUpdateDemoVideo } from '../api/update-demo-video';
import { useUploadDemoVideo } from '../api/upload-demo-video';
import { MAX_ACTIVE_GRID_VIDEOS } from '../data/demo-videos';
import {
  DemoPlaybackMode,
  DemoVideo,
  DemoViewMode,
  UpdateDemoVideoInput,
  UploadDemoVideoInput,
} from '../types';
import { formatCategoryLabel } from '../utils/format';

import { DemoVideoCard } from './demo-video-card';
import { DemoVideoFormDialog } from './demo-video-form-dialog';
import { DemoVideoPreviewModal } from './demo-video-preview-modal';
import { DemoVideosTable } from './demo-videos-table';

const ALL_CATEGORIES = 'All';

export const DemoPage: React.FC = () => {
  const { data: user } = useUser();
  const { addNotification } = useNotifications();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 250);
  const [selectedCategory, setSelectedCategory] = useState(ALL_CATEGORIES);
  const [viewMode, setViewMode] = useState<DemoViewMode>('grid');
  const [playbackMode, setPlaybackMode] = useState<DemoPlaybackMode>('auto');
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [hoveredVideoId, setHoveredVideoId] = useState<string | null>(null);
  const [visibleIds, setVisibleIds] = useState<Set<string>>(() => new Set());
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document !== 'undefined' ? !document.hidden : true,
  );

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<DemoVideo | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [optimisticOrderIds, setOptimisticOrderIds] = useState<string[] | null>(
    null,
  );
  const [isReordering, setIsReordering] = useState(false);

  const normalizedRole = (user?.role_name ?? user?.role ?? '').toLowerCase();
  const canManage =
    normalizedRole === 'owner' ||
    normalizedRole === 'admin' ||
    normalizedRole === 'super_admin';

  // Fetch categories from GET /api/v1/demo-videos/categories
  // (defaults merged with any custom categories in demo_videos).
  const categoriesQuery = useDemoVideoCategories();
  const availableCategories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data],
  );

  const filteredQueryParams = useMemo(
    () => ({
      category:
        selectedCategory !== ALL_CATEGORIES ? selectedCategory : undefined,
      search: debouncedSearch.trim() || undefined,
    }),
    [debouncedSearch, selectedCategory],
  );
  const hasFilters = Boolean(
    filteredQueryParams.category || filteredQueryParams.search,
  );
  const activeQuery = useDemoVideos({ params: filteredQueryParams });
  const serverVideos = useMemo(
    () => activeQuery.data ?? [],
    [activeQuery.data],
  );

  // Sync optimistic drag order back once the server query delivers updated data.
  useEffect(() => {
    if (!isReordering) {
      setOptimisticOrderIds(null);
    }
  }, [isReordering, serverVideos]);

  const videos = useMemo(() => {
    if (!optimisticOrderIds || hasFilters) return serverVideos;
    const byId = new Map(serverVideos.map((v) => [v.id, v]));
    const ordered: DemoVideo[] = [];
    for (const id of optimisticOrderIds) {
      const item = byId.get(id);
      if (item) {
        ordered.push(item);
        byId.delete(id);
      }
    }
    byId.forEach((item) => ordered.push(item));
    return ordered;
  }, [hasFilters, optimisticOrderIds, serverVideos]);

  const canReorder =
    canManage && !hasFilters && viewMode === 'grid' && videos.length > 1;

  const handleDragStart = useCallback((id: string) => {
    setDraggedId(id);
  }, []);

  const handleDragOver = useCallback(
    (id: string) => {
      if (draggedId && draggedId !== id) {
        setDragOverId(id);
      }
    },
    [draggedId],
  );

  const handleDragLeave = useCallback((id: string) => {
    setDragOverId((prev) => (prev === id ? null : prev));
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggedId(null);
    setDragOverId(null);
  }, []);

  const handleDrop = useCallback(
    async (targetId: string) => {
      const sourceId = draggedId;
      setDraggedId(null);
      setDragOverId(null);

      if (!sourceId || sourceId === targetId || !canReorder) return;

      const currentIds = videos.map((v) => v.id);
      const fromIndex = currentIds.indexOf(sourceId);
      const toIndex = currentIds.indexOf(targetId);
      if (fromIndex < 0 || toIndex < 0) return;

      const nextList = [...videos];
      const [moved] = nextList.splice(fromIndex, 1);
      nextList.splice(toIndex, 0, moved);

      setOptimisticOrderIds(nextList.map((v) => v.id));
      setIsReordering(true);

      const updates = nextList
        .map((video, index) => ({ video, nextOrder: index }))
        .filter(({ video, nextOrder }) => video.sortOrder !== nextOrder);

      try {
        await Promise.all(
          updates.map(({ video, nextOrder }) =>
            updateDemoVideo({ id: video.id, sortOrder: nextOrder }),
          ),
        );
        await queryClient.invalidateQueries({
          queryKey: queryKeys.demoVideos.all,
        });
        addNotification({
          type: 'success',
          title: 'Order updated',
          message: 'Demo card order has been saved.',
        });
      } catch {
        setOptimisticOrderIds(null);
      } finally {
        setIsReordering(false);
      }
    },
    [addNotification, canReorder, draggedId, queryClient, videos],
  );

  const uploadMutation = useUploadDemoVideo();
  const updateMutation = useUpdateDemoVideo();
  const deleteMutation = useDeleteDemoVideo();

  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsTabVisible(!document.hidden);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const categories = useMemo(
    () => [ALL_CATEGORIES, ...availableCategories],
    [availableCategories],
  );

  const processingCount = useMemo(
    () => videos.filter((v) => v.status === 'processing').length,
    [videos],
  );

  const handleVisibilityChange = useCallback(
    (id: string, isVisible: boolean) => {
      setVisibleIds((prev) => {
        const hasId = prev.has(id);
        if (isVisible === hasId) return prev;
        const next = new Set(prev);
        if (isVisible) {
          next.add(id);
        } else {
          next.delete(id);
        }
        return next;
      });
    },
    [],
  );

  const selectedIndex = useMemo(
    () => videos.findIndex((video) => video.id === selectedVideoId),
    [selectedVideoId, videos],
  );

  const selectedVideo: DemoVideo | null =
    selectedIndex >= 0 ? videos[selectedIndex] : null;

  // Pause all grid videos when modal is open, tab is hidden, or in table view,
  // and cap concurrent grid decoders to avoid overloading offline hardware.
  const activeVideoIds = useMemo(() => {
    const active = new Set<string>();
    if (viewMode !== 'grid' || selectedVideo || !isTabVisible) return active;

    if (playbackMode === 'hover') {
      if (hoveredVideoId) active.add(hoveredVideoId);
      return active;
    }

    if (hoveredVideoId) {
      const hovered = videos.find((v) => v.id === hoveredVideoId);
      if (hovered?.status === 'ready') {
        active.add(hoveredVideoId);
      }
    }

    for (const video of videos) {
      if (active.size >= MAX_ACTIVE_GRID_VIDEOS) break;
      if (video.status === 'ready' && visibleIds.has(video.id)) {
        active.add(video.id);
      }
    }

    return active;
  }, [
    hoveredVideoId,
    isTabVisible,
    playbackMode,
    selectedVideo,
    videos,
    viewMode,
    visibleIds,
  ]);

  const handlePrevious = useCallback(() => {
    if (videos.length <= 1 || selectedIndex < 0) return;
    const prevIndex = (selectedIndex - 1 + videos.length) % videos.length;
    setSelectedVideoId(videos[prevIndex].id);
  }, [selectedIndex, videos]);

  const handleNext = useCallback(() => {
    if (videos.length <= 1 || selectedIndex < 0) return;
    const nextIndex = (selectedIndex + 1) % videos.length;
    setSelectedVideoId(videos[nextIndex].id);
  }, [selectedIndex, videos]);

  const handleSelectVideo = useCallback((video: DemoVideo) => {
    setSelectedVideoId(video.id);
  }, []);

  const handleCloseModal = useCallback(() => {
    setSelectedVideoId(null);
  }, []);

  const handleOpenUpload = () => {
    setEditingVideo(null);
    setUploadProgress(null);
    setDialogOpen(true);
  };

  const handleOpenEdit = useCallback((video: DemoVideo) => {
    setEditingVideo(video);
    setUploadProgress(null);
    setDialogOpen(true);
  }, []);

  const handleCloseDialog = () => {
    if (uploadMutation.isPending || updateMutation.isPending) return;
    setDialogOpen(false);
    setEditingVideo(null);
    setUploadProgress(null);
  };

  const handleUploadSubmit = (
    input: Omit<UploadDemoVideoInput, 'onUploadProgress'>,
  ) => {
    setUploadProgress(0);
    uploadMutation.mutate(
      {
        ...input,
        onUploadProgress: (percent) => setUploadProgress(percent),
      },
      {
        onSuccess: (created) => {
          setDialogOpen(false);
          setUploadProgress(null);
          addNotification({
            type: 'success',
            title: 'Demo uploaded',
            message: `${created.title} queued for compression.`,
          });
        },
        onError: () => {
          setUploadProgress(null);
        },
      },
    );
  };

  const handleUpdateSubmit = (input: UpdateDemoVideoInput) => {
    updateMutation.mutate(input, {
      onSuccess: (updated) => {
        setDialogOpen(false);
        setEditingVideo(null);
        addNotification({
          type: 'success',
          title: 'Demo updated',
          message: `${updated.title} has been updated.`,
        });
      },
    });
  };

  const handleDeleteVideo = useCallback(
    (video: DemoVideo) => {
      if (
        !window.confirm(
          `Delete "${video.title}"? This will permanently remove the video files from the server.`,
        )
      ) {
        return;
      }

      setDeletingId(video.id);
      deleteMutation.mutate(video.id, {
        onSuccess: () => {
          if (selectedVideoId === video.id) {
            setSelectedVideoId(null);
          }
          addNotification({
            type: 'success',
            title: 'Demo deleted',
            message: `${video.title} was removed.`,
          });
        },
        onSettled: () => {
          setDeletingId(null);
        },
      });
    },
    [addNotification, deleteMutation, selectedVideoId],
  );

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5 p-4 sm:p-6">
      <header className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                DEMO
              </h1>
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
                {videos.length} videos
              </span>
              {processingCount > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:border-amber-800/40 dark:bg-amber-950/40 dark:text-amber-300">
                  <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                  {processingCount} compressing
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Offline detection showcase. Click any card or row to preview the
              full video.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search demos or labels..."
                aria-label="Search demo videos"
                className="h-9 w-56 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-blue focus:bg-white focus:outline-none focus:ring-1 focus:ring-brand-blue dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:focus:border-blue-400 dark:focus:bg-brand-dark-elevated sm:w-64"
              />
            </div>

            <div
              className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-white/10 dark:bg-white/5"
              role="group"
              aria-label="View mode"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                className={cn(
                  'inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors',
                  viewMode === 'grid'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-brand-dark-elevated dark:text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
                )}
              >
                <LayoutGrid className="size-3.5" aria-hidden="true" />
                Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-pressed={viewMode === 'table'}
                className={cn(
                  'inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors',
                  viewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-brand-dark-elevated dark:text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
                )}
              >
                <Table2 className="size-3.5" aria-hidden="true" />
                Table
              </button>
            </div>

            {viewMode === 'grid' && (
              <button
                type="button"
                onClick={() =>
                  setPlaybackMode((mode) =>
                    mode === 'auto' ? 'hover' : 'auto',
                  )
                }
                aria-pressed={playbackMode === 'auto'}
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  playbackMode === 'auto'
                    ? 'border-brand-blue/30 bg-brand-blue/10 text-brand-blue hover:bg-brand-blue/15 dark:border-blue-400/30 dark:bg-blue-400/15 dark:text-blue-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10',
                )}
                title={
                  playbackMode === 'auto'
                    ? `Auto-playing up to ${MAX_ACTIVE_GRID_VIDEOS} visible previews`
                    : 'Playing preview only when hovered or focused'
                }
              >
                {playbackMode === 'auto' ? (
                  <>
                    <PlayCircle className="size-4" aria-hidden="true" />
                    Auto-Play Grid
                  </>
                ) : (
                  <>
                    <PauseCircle className="size-4" aria-hidden="true" />
                    Hover to Play
                  </>
                )}
              </button>
            )}

            {canManage && (
              <Button
                type="button"
                onClick={handleOpenUpload}
                className="h-9 gap-1.5 text-xs font-semibold"
              >
                <Upload className="size-4" aria-hidden="true" />
                Upload Demo
              </Button>
            )}
          </div>
        </div>

        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter demos by category"
        >
          {categories.map((category) => {
            const isSelected = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                aria-pressed={isSelected}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  isSelected
                    ? 'border-brand-blue bg-brand-blue text-white dark:border-blue-500 dark:bg-blue-500'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white',
                )}
              >
                {category === ALL_CATEGORIES
                  ? ALL_CATEGORIES
                  : formatCategoryLabel(category)}
              </button>
            );
          })}
          {viewMode === 'grid' && (
            <span className="ml-auto hidden text-xs text-slate-400 sm:inline">
              {canReorder ? 'Drag cards to reorder • ' : ''}Active previews:{' '}
              {activeVideoIds.size}/{MAX_ACTIVE_GRID_VIDEOS} max
            </span>
          )}
        </div>
      </header>

      {activeQuery.isLoading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white px-6 py-20 dark:border-white/10 dark:bg-brand-dark-card">
          <Spinner size="lg" />
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            Loading demo videos...
          </p>
        </div>
      ) : activeQuery.isError ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-white px-6 py-16 text-center dark:border-red-900/40 dark:bg-brand-dark-card">
          <AlertCircle
            className="mb-3 size-8 text-red-500"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Failed to load demo videos
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Verify that the backend server is running and reachable.
          </p>
          <button
            type="button"
            onClick={() => activeQuery.refetch()}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : videos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-white/15 dark:bg-brand-dark-card">
          <Film className="mb-3 size-8 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {hasFilters ? 'No matching demo videos' : 'No demo videos yet'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {hasFilters
              ? 'Try clearing your search or selecting a different category.'
              : canManage
                ? 'Upload your first detection demo video to compress and showcase it here.'
                : 'Demo videos uploaded by an administrator will appear here.'}
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory(ALL_CATEGORIES);
              }}
              className="mt-4 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
            >
              Reset Filters
            </button>
          ) : canManage ? (
            <Button
              type="button"
              onClick={handleOpenUpload}
              className="mt-4 gap-1.5 text-xs font-semibold"
            >
              <Upload className="size-4" aria-hidden="true" />
              Upload Demo
            </Button>
          ) : null}
        </div>
      ) : viewMode === 'grid' ? (
        <section
          aria-label="Detection demo videos"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {videos.map((video) => (
            <DemoVideoCard
              key={video.id}
              video={video}
              isActive={activeVideoIds.has(video.id)}
              canManage={canManage}
              isDeleting={deletingId === video.id}
              isDraggable={canReorder}
              isDragging={draggedId === video.id}
              isDragOver={dragOverId === video.id}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onDragEnd={handleDragEnd}
              onVisibilityChange={handleVisibilityChange}
              onHoverChange={setHoveredVideoId}
              onSelect={handleSelectVideo}
              onEdit={handleOpenEdit}
              onDelete={handleDeleteVideo}
            />
          ))}
        </section>
      ) : (
        <DemoVideosTable
          videos={videos}
          canManage={canManage}
          deletingId={deletingId}
          onSelect={handleSelectVideo}
          onEdit={handleOpenEdit}
          onDelete={handleDeleteVideo}
        />
      )}

      <DemoVideoPreviewModal
        video={selectedVideo}
        currentIndex={selectedIndex}
        totalCount={videos.length}
        onClose={handleCloseModal}
        onPrevious={handlePrevious}
        onNext={handleNext}
      />

      <DemoVideoFormDialog
        open={dialogOpen}
        editingVideo={editingVideo}
        categories={availableCategories}
        isSubmitting={uploadMutation.isPending || updateMutation.isPending}
        uploadProgress={uploadProgress}
        onClose={handleCloseDialog}
        onUpload={handleUploadSubmit}
        onUpdate={handleUpdateSubmit}
      />
    </div>
  );
};
