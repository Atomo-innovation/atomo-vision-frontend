import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import React, { useMemo, useRef } from 'react';

import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { cn } from '@/utils/cn';

type CameraUIRoomFilterProps = {
  cameras: AdoptedCamera[];
  selectedRoom: string;
  onSelectRoom: (room: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
};

export const CameraUIRoomFilter: React.FC<CameraUIRoomFilterProps> = ({
  cameras,
  selectedRoom,
  onSelectRoom,
  searchQuery,
  onSearchChange,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Extract rooms & zones with counts
  const roomTabs = useMemo(() => {
    const map = new Map<string, number>();
    for (const cam of cameras) {
      const roomKey = cam.room?.trim() || cam.zone?.trim() || 'General';
      map.set(roomKey, (map.get(roomKey) || 0) + 1);
    }

    const tabs: Array<{ id: string; label: string; count: number }> = [
      { id: 'all', label: 'All Cameras', count: cameras.length },
    ];

    Array.from(map.entries()).forEach(([room, count]) => {
      tabs.push({ id: room, label: room, count });
    });

    return tabs;
  }, [cameras]);

  const handleScroll = (offset: number) => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/85 bg-white p-3 shadow-[0_1px_3px_0_rgba(0,0,0,0.03)] transition-colors duration-150 dark:border-white/10 dark:bg-[#111724] dark:shadow-[0_2px_8px_rgba(0,0,0,0.4)] sm:flex-row sm:items-center sm:justify-between">
      {/* Horizontal Filter Pill Strip */}
      <div className="relative flex min-w-0 flex-1 items-center">
        <button
          type="button"
          onClick={() => handleScroll(-180)}
          aria-label="Scroll rooms left"
          className="mr-2 hidden size-8 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-slate-50 text-slate-600 shadow-[0_1px_2px_0_rgba(0,0,0,0.02)] transition-[transform,background-color,color] duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5] active:scale-[0.96] dark:border-white/10 dark:bg-[#182030] dark:text-slate-300 dark:hover:bg-[#202b40] dark:hover:text-white sm:flex"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>

        <div
          ref={scrollContainerRef}
          className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto scroll-smooth py-0.5"
        >
          {roomTabs.map((tab) => {
            const isActive =
              (tab.id === 'all' && (!selectedRoom || selectedRoom === 'all')) ||
              selectedRoom === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectRoom(tab.id === 'all' ? '' : tab.id)}
                aria-pressed={isActive}
                aria-label={`Filter by ${tab.label} (${tab.count} feeds)`}
                className={cn(
                  'flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold tracking-tight transition-[transform,background-color,border-color,color,box-shadow] duration-150 ease-spring active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5] focus-visible:ring-offset-2',
                  isActive
                    ? 'bg-[#1b55f5] text-white shadow-[0_1px_3px_0_rgba(27,85,245,0.25),inset_0_1px_0_0_rgba(255,255,255,0.2)]'
                    : 'border border-slate-200/80 dark:border-white/10 bg-slate-50/90 dark:bg-[#182030] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#202b40] hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-white/20',
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    'rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums',
                    isActive
                      ? 'bg-blue-700/60 text-white shadow-inner'
                      : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-400',
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => handleScroll(180)}
          aria-label="Scroll rooms right"
          className="ml-2 mr-3 hidden size-8 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-slate-50 text-slate-600 shadow-[0_1px_2px_0_rgba(0,0,0,0.02)] transition-[transform,background-color,color] duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5] active:scale-[0.96] dark:border-white/10 dark:bg-[#182030] dark:text-slate-300 dark:hover:bg-[#202b40] dark:hover:text-white sm:flex"
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="hidden h-6 w-px bg-slate-200 dark:bg-white/10 sm:block" />

      {/* Clean Search Input */}
      <div className="relative shrink-0 sm:w-64">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500"
          aria-hidden="true"
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Filter feeds by name or zone..."
          aria-label="Filter feeds by name or room"
          className="h-9 w-full rounded-xl border border-slate-200/90 bg-slate-50 px-8 text-xs font-medium text-slate-900 shadow-[0_1px_2px_0_rgba(0,0,0,0.02)] transition-[border-color,box-shadow] duration-150 placeholder:text-slate-400 focus-visible:border-[#1b55f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5]/20 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100 dark:placeholder:text-slate-500"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear room search filter"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
};
