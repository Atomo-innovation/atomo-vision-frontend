import {
  Grid2X2,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import type { CameraStatus } from '@/features/cameras/adopted/components/adopted-cameras';
import { cn } from '@/utils/cn';

export type StatusFilterOption = 'All' | CameraStatus;
export type GroupByOption = 'none' | 'zone' | 'department' | 'provider';
export type ViewModeOption = 'grid' | 'table' | 'matrix';

type CameraFilterBarProps = {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  statusFilter: StatusFilterOption;
  onStatusFilterChange: (status: StatusFilterOption) => void;
  groupBy: GroupByOption;
  onGroupByChange: (groupBy: GroupByOption) => void;
  viewMode: ViewModeOption;
  onViewModeChange: (viewMode: ViewModeOption) => void;
  counts: {
    all: number;
    online: number;
    connecting: number;
    error: number;
  };
  totalFiltered: number;
};

const CameraFilterBarComponent = ({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  groupBy,
  onGroupByChange,
  viewMode,
  onViewModeChange,
  counts,
  totalFiltered,
}: CameraFilterBarProps) => {
  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    statusFilter !== 'All' ||
    groupBy !== 'none';

  const clearFilters = () => {
    onSearchChange('');
    onStatusFilterChange('All');
    onGroupByChange('none');
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Search Box */}
        <div className="relative min-w-[240px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by name, room, IP, zone, model..."
            aria-label="Search cameras"
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-8 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-400"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              title="Clear search"
              aria-label="Clear search"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {/* Grouping selector & View Mode toggle */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <SlidersHorizontal
              className="size-3.5 text-slate-400"
              aria-hidden="true"
            />
            <span className="font-medium">Group by:</span>
            <select
              value={groupBy}
              onChange={(e) => onGroupByChange(e.target.value as GroupByOption)}
              aria-label="Group cameras by"
              className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-sm outline-none transition-colors hover:border-slate-300 focus:border-slate-400 focus:ring-1 focus:ring-slate-400"
            >
              <option value="none">None</option>
              <option value="zone">Zone</option>
              <option value="department">Department</option>
              <option value="provider">Provider</option>
            </select>
          </div>

          <div className="h-4 w-px bg-slate-200" />

          {/* Grid vs Matrix vs Table View Mode */}
          <div className="flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5">
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              className={cn(
                'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all',
                viewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900',
              )}
              title="Card Grid View"
            >
              <LayoutGrid className="size-3.5" aria-hidden="true" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('matrix')}
              className={cn(
                'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all',
                viewMode === 'matrix'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900',
              )}
              title="Surveillance Matrix Wall"
            >
              <Grid2X2 className="size-3.5" aria-hidden="true" />
              <span>Matrix</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('table')}
              className={cn(
                'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all',
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900',
              )}
              title="Dense Table View"
            >
              <List className="size-3.5" aria-hidden="true" />
              <span>Table</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter Pills & Result Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onStatusFilterChange('All')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors',
              statusFilter === 'All'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
            )}
          >
            All
            <span
              className={cn(
                'rounded-full px-1.5 py-0.2 text-[10px] font-semibold tabular-nums',
                statusFilter === 'All'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-200 text-slate-700',
              )}
            >
              {counts.all}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onStatusFilterChange('Online')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors',
              statusFilter === 'Online'
                ? 'bg-emerald-600 text-white'
                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
            )}
          >
            <span className="size-1.5 rounded-full bg-emerald-500" />
            Online
            <span
              className={cn(
                'rounded-full px-1.5 py-0.2 text-[10px] font-semibold tabular-nums',
                statusFilter === 'Online'
                  ? 'bg-white/20 text-white'
                  : 'bg-emerald-200/60 text-emerald-800',
              )}
            >
              {counts.online}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onStatusFilterChange('Connecting')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors',
              statusFilter === 'Connecting'
                ? 'bg-amber-600 text-white'
                : 'bg-amber-50 text-amber-700 hover:bg-amber-100',
            )}
          >
            <span className="size-1.5 rounded-full bg-amber-500" />
            Connecting
            <span
              className={cn(
                'rounded-full px-1.5 py-0.2 text-[10px] font-semibold tabular-nums',
                statusFilter === 'Connecting'
                  ? 'bg-white/20 text-white'
                  : 'bg-amber-200/60 text-amber-800',
              )}
            >
              {counts.connecting}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onStatusFilterChange('Error')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors',
              statusFilter === 'Error'
                ? 'bg-red-600 text-white'
                : 'bg-red-50 text-red-700 hover:bg-red-100',
            )}
          >
            <span className="size-1.5 rounded-full bg-red-500" />
            Offline / Error
            <span
              className={cn(
                'rounded-full px-1.5 py-0.2 text-[10px] font-semibold tabular-nums',
                statusFilter === 'Error'
                  ? 'bg-white/20 text-white'
                  : 'bg-red-200/60 text-red-800',
              )}
            >
              {counts.error}
            </span>
          </button>

          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="h-7 px-2 text-xs text-slate-500 hover:text-slate-900"
            >
              Reset filters
            </Button>
          ) : null}
        </div>

        <div className="text-xs text-slate-500">
          Showing{' '}
          <span className="font-semibold tabular-nums text-slate-800">
            {totalFiltered}
          </span>{' '}
          of{' '}
          <span className="font-semibold tabular-nums text-slate-800">
            {counts.all}
          </span>{' '}
          cameras
        </div>
      </div>
    </div>
  );
};

export const CameraFilterBar = React.memo(CameraFilterBarComponent);
