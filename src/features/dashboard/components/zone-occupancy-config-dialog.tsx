import { zodResolver } from '@hookform/resolvers/zod';
import { SlidersHorizontal, X } from 'lucide-react';
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';

import { useUpsertZoneOccupancyConfig } from '../api/person-analytics';
import type { ZoneType } from '../types/person-analytics';

const zoneConfigSchema = z
  .object({
    zone_type: z.enum(['building', 'floor', 'area', 'room']),
    max_capacity: z.preprocess(
      (value) =>
        value === '' || value === null || value === undefined
          ? null
          : Number(value),
      z.number().int().positive('Capacity must be greater than 0').nullable(),
    ),
    filling_threshold_pct: z.coerce
      .number()
      .int()
      .min(1, 'Minimum 1%')
      .max(99, 'Maximum 99%'),
    full_threshold_pct: z.coerce
      .number()
      .int()
      .min(2, 'Minimum 2%')
      .max(100, 'Maximum 100%'),
    is_restricted: z.boolean(),
  })
  .refine((data) => data.full_threshold_pct > data.filling_threshold_pct, {
    message: 'Full threshold must be greater than Filling threshold',
    path: ['full_threshold_pct'],
  });

type ZoneConfigFormValues = z.infer<typeof zoneConfigSchema>;

export interface ZoneConfigTarget {
  zoneId: string;
  zoneName: string;
  zoneType: ZoneType;
  maxCapacity: number | null;
  fillingThresholdPct: number;
  fullThresholdPct: number;
  isRestricted: boolean;
}

interface ZoneOccupancyConfigDialogProps {
  target: ZoneConfigTarget | null;
  onClose: () => void;
}

export const ZoneOccupancyConfigDialog: React.FC<
  ZoneOccupancyConfigDialogProps
> = ({ target, onClose }) => {
  const { addNotification } = useNotifications();
  const upsertMutation = useUpsertZoneOccupancyConfig();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ZoneConfigFormValues>({
    resolver: zodResolver(zoneConfigSchema),
    defaultValues: {
      zone_type: 'area',
      max_capacity: null,
      filling_threshold_pct: 60,
      full_threshold_pct: 90,
      is_restricted: false,
    },
  });

  useEffect(() => {
    if (!target) return;
    reset({
      zone_type: target.zoneType,
      max_capacity: target.maxCapacity,
      filling_threshold_pct: target.fillingThresholdPct,
      full_threshold_pct: target.fullThresholdPct,
      is_restricted: target.isRestricted,
    });
  }, [target, reset]);

  useEffect(() => {
    if (!target) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [target, onClose]);

  if (!target) return null;

  const onSubmit = async (values: ZoneConfigFormValues) => {
    await upsertMutation.mutateAsync({
      zoneId: target.zoneId,
      data: values,
    });
    addNotification({
      type: 'success',
      title: 'Zone capacity updated',
      message: `Saved occupancy settings for ${target.zoneName}.`,
    });
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zone-config-dialog-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-white/10 dark:bg-brand-dark-card">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-[#1b55f5]/10 text-[#1b55f5]">
              <SlidersHorizontal className="size-4" />
            </div>
            <div>
              <h2
                id="zone-config-dialog-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                Zone Capacity Settings
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {target.zoneName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Zone Type
              </span>
              <select
                {...register('zone_type')}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-[#1b55f5]/20 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-200"
              >
                <option value="building">Building</option>
                <option value="floor">Floor</option>
                <option value="area">Area</option>
                <option value="room">Room</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Max Capacity
              </span>
              <input
                type="number"
                min={1}
                placeholder="e.g. 25"
                {...register('max_capacity')}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-[#1b55f5]/20 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-200"
              />
              {errors.max_capacity ? (
                <p className="text-xs text-red-600">
                  {errors.max_capacity.message}
                </p>
              ) : null}
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Filling Threshold (%)
              </span>
              <input
                type="number"
                min={1}
                max={99}
                {...register('filling_threshold_pct')}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-[#1b55f5]/20 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-200"
              />
              {errors.filling_threshold_pct ? (
                <p className="text-xs text-red-600">
                  {errors.filling_threshold_pct.message}
                </p>
              ) : null}
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Full Threshold (%)
              </span>
              <input
                type="number"
                min={2}
                max={100}
                {...register('full_threshold_pct')}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-[#1b55f5]/20 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-200"
              />
              {errors.full_threshold_pct ? (
                <p className="text-xs text-red-600">
                  {errors.full_threshold_pct.message}
                </p>
              ) : null}
            </label>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/5">
            <input
              type="checkbox"
              {...register('is_restricted')}
              className="accent-[#1b55f5]"
            />
            <div>
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                Restricted / Dangerous Zone
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                Highlight any person presence inside this zone
              </span>
            </div>
          </label>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-white/10">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              isLoading={upsertMutation.isPending}
            >
              Save Config
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
};
