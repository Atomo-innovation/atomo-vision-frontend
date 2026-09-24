import { Camera, Cpu, HardDrive, Shield, Thermometer, Zap } from 'lucide-react';
import React from 'react';
import SkeletonComponent, {
  SkeletonProps,
  SkeletonTheme,
  SkeletonThemeProps,
} from 'react-loading-skeleton';

import { cn } from '@/utils/cn';

/**
 * Re-export base Skeleton
 */
export const Skeleton: React.FC<SkeletonProps> = (props) => {
  return <SkeletonComponent {...props} />;
};

/**
 * App-wide Skeleton Theme Wrapper
 * Preconfigures slate design tokens for seamless light/dark integration.
 */
export const AppSkeletonTheme: React.FC<SkeletonThemeProps> = ({
  children,
  baseColor = '#e2e8f0', // slate-200
  highlightColor = '#f8fafc', // slate-50
  borderRadius = '0.5rem',
  duration = 1.4,
  ...rest
}) => {
  return (
    <SkeletonTheme
      baseColor={baseColor}
      highlightColor={highlightColor}
      borderRadius={borderRadius}
      duration={duration}
      {...rest}
    >
      {children}
    </SkeletonTheme>
  );
};

export { SkeletonTheme };

/* ─────────────────────────────────────────────────────────────
   1. Camera Card & Grid Skeletons
   ───────────────────────────────────────────────────────────── */

export type CameraCardSkeletonProps = React.HTMLAttributes<HTMLDivElement> & {
  className?: string;
  densityMode?: 'compact' | 'comfortable' | 'spacious';
};

export const CameraCardSkeleton: React.FC<CameraCardSkeletonProps> = ({
  className,
  densityMode = 'comfortable',
  ...rest
}) => {
  const isCompact = densityMode === 'compact';

  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-[0_1px_3px_0_rgba(0,0,0,0.03),0_4px_16px_-4px_rgba(0,0,0,0.03)]',
        isCompact ? 'p-2.5' : 'p-3.5',
        className,
      )}
      {...rest}
    >
      {/* Top Meta Bar */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Skeleton circle width={10} height={10} />
          <Skeleton width={isCompact ? 90 : 130} height={16} />
        </div>
        <div className="flex items-center gap-1.5">
          <Skeleton
            width={isCompact ? 45 : 60}
            height={20}
            borderRadius={9999}
          />
          <Skeleton width={24} height={24} borderRadius={6} />
        </div>
      </div>

      {/* 16:9 Video Canvas Placeholder */}
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-100">
        <Skeleton height="100%" containerClassName="block h-full w-full" />
        <div className="absolute inset-0 flex items-center justify-center text-slate-300">
          <Camera className="size-8 opacity-40" aria-hidden="true" />
        </div>
        <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
          <Skeleton width={50} height={16} borderRadius={4} />
          <Skeleton width={40} height={16} borderRadius={4} />
        </div>
      </div>

      {/* Footer Info & Action Bar */}
      {!isCompact && (
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
          <div className="flex items-center gap-2">
            <Skeleton width={70} height={14} />
            <Skeleton width={50} height={14} />
          </div>
          <div className="flex items-center gap-1.5">
            <Skeleton width={28} height={28} borderRadius={6} />
            <Skeleton width={28} height={28} borderRadius={6} />
          </div>
        </div>
      )}
    </div>
  );
};

export type CameraGridSkeletonProps = React.HTMLAttributes<HTMLDivElement> & {
  count?: number;
  densityMode?: 'compact' | 'comfortable' | 'spacious';
  className?: string;
};

export const CameraGridSkeleton: React.FC<CameraGridSkeletonProps> = ({
  count = 6,
  densityMode = 'comfortable',
  className,
  ...rest
}) => {
  const gridClass =
    densityMode === 'compact'
      ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3'
      : densityMode === 'spacious'
        ? 'grid-cols-1 md:grid-cols-2 gap-6'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4';

  return (
    <div className={cn('grid', gridClass, className)} {...rest}>
      {Array.from({ length: count }).map((_, i) => (
        <CameraCardSkeleton key={i} densityMode={densityMode} />
      ))}
    </div>
  );
};

/* ─────────────────────────────────────────────────────────────
   2. Live AI Detection Events Skeleton
   ───────────────────────────────────────────────────────────── */

export type RecentEventsListSkeletonProps =
  React.HTMLAttributes<HTMLElement> & {
    count?: number;
    className?: string;
  };

export const RecentEventsListSkeleton: React.FC<
  RecentEventsListSkeletonProps
> = ({ count = 5, className, ...rest }) => {
  return (
    <section
      className={cn(
        'overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-[0_1px_3px_0_rgba(0,0,0,0.03),0_4px_16px_-4px_rgba(0,0,0,0.03)]',
        className,
      )}
      {...rest}
    >
      <header className="flex items-center justify-between border-b border-slate-200/80 bg-slate-50/70 px-6 py-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Zap className="size-4 text-slate-300" aria-hidden="true" />
            <Skeleton width={140} height={18} />
          </div>
          <Skeleton width={220} height={12} />
        </div>
        <Skeleton width={70} height={22} borderRadius={9999} />
      </header>

      <ul className="divide-y divide-slate-100/90">
        {Array.from({ length: count }).map((_, i) => (
          <li
            key={i}
            className="flex items-center justify-between gap-4 px-6 py-3.5"
          >
            <div className="flex items-center gap-3">
              <Skeleton circle width={32} height={32} />
              <div className="space-y-1.5">
                <Skeleton width={130} height={15} />
                <Skeleton width={90} height={12} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Skeleton width={60} height={18} borderRadius={9999} />
              <Skeleton width={45} height={14} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};

/* ─────────────────────────────────────────────────────────────
   3. Device Skeletons (Cards & Table)
   ───────────────────────────────────────────────────────────── */

export type DeviceCardSkeletonProps = React.HTMLAttributes<HTMLDivElement> & {
  className?: string;
};

export const DeviceCardSkeleton: React.FC<DeviceCardSkeletonProps> = ({
  className,
  ...rest
}) => {
  return (
    <div
      className={cn(
        'flex flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-[0_1px_3px_0_rgba(0,0,0,0.03),0_4px_16px_-4px_rgba(0,0,0,0.03)]',
        className,
      )}
      {...rest}
    >
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Skeleton circle width={36} height={36} />
            <div className="space-y-1">
              <Skeleton width={120} height={16} />
              <Skeleton width={70} height={12} />
            </div>
          </div>
          <Skeleton width={60} height={22} borderRadius={9999} />
        </div>

        <div className="mt-4 space-y-2 rounded-xl bg-slate-50/80 p-3">
          <div className="flex justify-between">
            <Skeleton width={40} height={12} />
            <Skeleton width={90} height={12} />
          </div>
          <div className="flex justify-between">
            <Skeleton width={45} height={12} />
            <Skeleton width={110} height={12} />
          </div>
          <div className="flex justify-between">
            <Skeleton width={35} height={12} />
            <Skeleton width={80} height={12} />
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
        <Skeleton width={70} height={30} borderRadius={6} />
        <Skeleton width={70} height={30} borderRadius={6} />
      </div>
    </div>
  );
};

export type DeviceGridSkeletonProps = React.HTMLAttributes<HTMLDivElement> & {
  count?: number;
  className?: string;
};

export const DeviceGridSkeleton: React.FC<DeviceGridSkeletonProps> = ({
  count = 4,
  className,
  ...rest
}) => {
  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3',
        className,
      )}
      {...rest}
    >
      {Array.from({ length: count }).map((_, i) => (
        <DeviceCardSkeleton key={i} />
      ))}
    </div>
  );
};

export type DeviceTableSkeletonProps = React.HTMLAttributes<HTMLDivElement> & {
  rows?: number;
  className?: string;
};

export const DeviceTableSkeleton: React.FC<DeviceTableSkeletonProps> = ({
  rows = 5,
  className,
  ...rest
}) => {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm',
        className,
      )}
      {...rest}
    >
      <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-3">
        <div className="flex items-center justify-between">
          <Skeleton width={140} height={16} />
          <Skeleton width={80} height={28} borderRadius={6} />
        </div>
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="flex items-center justify-between px-4 py-3.5"
          >
            <div className="flex items-center gap-3">
              <Skeleton circle width={24} height={24} />
              <div className="space-y-1">
                <Skeleton width={140} height={14} />
                <Skeleton width={90} height={11} />
              </div>
            </div>
            <div className="flex items-center gap-4">
              <Skeleton width={80} height={14} />
              <Skeleton width={60} height={20} borderRadius={9999} />
              <Skeleton width={70} height={28} borderRadius={6} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────────────────────────
   4. Device Health & Telemetry Detail Skeleton
   ───────────────────────────────────────────────────────────── */

export type DeviceHealthDetailSkeletonProps =
  React.HTMLAttributes<HTMLDivElement> & {
    className?: string;
  };

export const DeviceHealthDetailSkeleton: React.FC<
  DeviceHealthDetailSkeletonProps
> = ({ className, ...rest }) => {
  return (
    <div className={cn('space-y-6', className)} {...rest}>
      {/* 4-Metric Gauges */}
      <section className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { icon: Cpu, label: 'CPU USAGE' },
          { icon: Zap, label: 'NPU USAGE' },
          { icon: HardDrive, label: 'RAM' },
          { icon: Thermometer, label: 'TEMPERATURE' },
        ].map((item, idx) => (
          <div
            key={idx}
            className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2.5"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                {item.label}
              </p>
              <item.icon className="size-3.5 text-slate-400" />
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <Skeleton width={60} height={24} />
              <Skeleton width={40} height={14} />
            </div>
            <div className="mt-2">
              <Skeleton height={6} borderRadius={4} />
            </div>
          </div>
        ))}
      </section>

      {/* 2-Column Metadata & Telemetry Cards */}
      <section className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <Skeleton width={90} height={16} />
            <Skeleton width={40} height={14} />
          </div>
          <div className="space-y-2.5 divide-y divide-slate-100">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex justify-between pt-2">
                <Skeleton width={80} height={14} />
                <Skeleton width={120} height={14} />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <Skeleton width={100} height={16} />
            <Skeleton width={50} height={14} />
          </div>
          <div className="space-y-2.5 divide-y divide-slate-100">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex justify-between pt-2">
                <Skeleton width={90} height={14} />
                <Skeleton width={110} height={14} />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

/* ─────────────────────────────────────────────────────────────
   5. Detection Event History & Detail Modal Skeletons
   ───────────────────────────────────────────────────────────── */

export type DetectionEventHistorySkeletonProps =
  React.HTMLAttributes<HTMLDivElement> & {
    rows?: number;
    className?: string;
  };

export const DetectionEventHistorySkeleton: React.FC<
  DetectionEventHistorySkeletonProps
> = ({ rows = 6, className, ...rest }) => {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-sm',
        className,
      )}
      {...rest}
    >
      {/* History Header & Search Filters Bar */}
      <div className="border-b border-slate-200/80 bg-slate-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Skeleton circle width={20} height={20} />
            <Skeleton width={180} height={18} />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton width={140} height={32} borderRadius={6} />
            <Skeleton width={110} height={32} borderRadius={6} />
            <Skeleton width={75} height={32} borderRadius={6} />
          </div>
        </div>
      </div>

      {/* History Table Body */}
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <Skeleton width={48} height={36} borderRadius={6} />
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Skeleton width={110} height={15} />
                  <Skeleton width={50} height={16} borderRadius={9999} />
                </div>
                <Skeleton width={160} height={12} />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Skeleton width={80} height={14} />
              <Skeleton width={65} height={26} borderRadius={6} />
            </div>
          </div>
        ))}
      </div>

      {/* Pagination Footer */}
      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/60 px-4 py-3">
        <Skeleton width={100} height={14} />
        <div className="flex items-center gap-2">
          <Skeleton width={60} height={28} borderRadius={6} />
          <Skeleton width={60} height={28} borderRadius={6} />
        </div>
      </div>
    </div>
  );
};

export type DetectionEventDetailModalSkeletonProps =
  React.HTMLAttributes<HTMLDivElement> & {
    className?: string;
  };

export const DetectionEventDetailModalSkeleton: React.FC<
  DetectionEventDetailModalSkeletonProps
> = ({ className, ...rest }) => {
  return (
    <div className={cn('space-y-5 p-6', className)} {...rest}>
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <Skeleton width={160} height={20} />
          <Skeleton width={110} height={12} />
        </div>
        <Skeleton circle width={28} height={28} />
      </div>

      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-100">
        <Skeleton height="100%" containerClassName="block h-full w-full" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-lg border border-slate-200 p-2.5">
            <Skeleton width={50} height={11} />
            <Skeleton width={70} height={16} className="mt-1" />
          </div>
        ))}
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────────────────────────
   6. Settings & Setup Form Skeletons
   ───────────────────────────────────────────────────────────── */

export type SettingsFormSkeletonProps = React.HTMLAttributes<HTMLDivElement> & {
  fields?: number;
  title?: string;
  className?: string;
};

export const SettingsFormSkeleton: React.FC<SettingsFormSkeletonProps> = ({
  fields = 5,
  className,
  ...rest
}) => {
  return (
    <div className={cn('space-y-5', className)} {...rest}>
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-2">
          <Skeleton width={130} height={18} />
          <Skeleton width={210} height={12} className="mt-1" />
        </div>

        {Array.from({ length: fields }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton width={90} height={14} />
            <Skeleton height={36} borderRadius={6} />
          </div>
        ))}

        <div className="pt-2">
          <Skeleton width={120} height={36} borderRadius={6} />
        </div>
      </div>
    </div>
  );
};

export type SetupWizardSkeletonProps = React.HTMLAttributes<HTMLDivElement> & {
  className?: string;
};

export const SetupWizardSkeleton: React.FC<SetupWizardSkeletonProps> = ({
  className,
  ...rest
}) => {
  return (
    <div className={cn('space-y-6', className)} {...rest}>
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <Shield className="size-5 text-slate-300" />
          <Skeleton width={160} height={18} />
        </div>
        <div className="space-y-2">
          <Skeleton width="90%" height={14} />
          <Skeleton width="70%" height={14} />
          <Skeleton width="80%" height={14} />
        </div>
      </div>

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between border-b pb-3">
          <Skeleton width={180} height={16} />
          <Skeleton width={60} height={20} borderRadius={9999} />
        </div>
        <div className="space-y-2.5">
          <Skeleton width={140} height={14} />
          <Skeleton width={180} height={14} />
          <Skeleton width={120} height={14} />
        </div>
      </div>

      <div className="flex items-center gap-4">
        <Skeleton width={100} height={36} borderRadius={6} />
        <Skeleton width={120} height={36} borderRadius={6} />
      </div>
    </div>
  );
};

export type SnapshotGallerySkeletonProps =
  React.HTMLAttributes<HTMLDivElement> & {
    count?: number;
    className?: string;
  };

export const SnapshotGallerySkeleton: React.FC<
  SnapshotGallerySkeletonProps
> = ({ count = 6, className, ...rest }) => {
  return (
    <div
      className={cn(
        'grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4',
        className,
      )}
      {...rest}
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="relative aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
        >
          <Skeleton height="100%" containerClassName="block h-full w-full" />
          <div className="absolute bottom-1.5 left-1.5">
            <Skeleton width={50} height={12} borderRadius={4} />
          </div>
        </div>
      ))}
    </div>
  );
};
