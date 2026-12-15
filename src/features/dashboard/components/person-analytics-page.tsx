import { History, LayoutDashboard } from 'lucide-react';
import React, { useState } from 'react';

import { DetectionEventHistory } from '@/features/cameras/history/components/detection-event-history';

import { PersonAnalyticsDashboard } from './person-analytics-dashboard';

type PersonAnalyticsTab = 'overview' | 'history';

export const PersonAnalyticsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PersonAnalyticsTab>('overview');

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden p-4">
      <div className="flex shrink-0 flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Person Analytics
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Live person occupancy, surveillance bounding boxes, crowd density
          heatmaps, and person detection events.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Person analytics views"
        className="flex shrink-0 items-center gap-2 border-b border-slate-200 dark:border-white/10"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          onClick={() => setActiveTab('overview')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === 'overview'
              ? 'border-[#1b55f5] text-[#1b55f5]'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <LayoutDashboard className="size-4 shrink-0" aria-hidden="true" />
          <span>Overview</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          onClick={() => setActiveTab('history')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === 'history'
              ? 'border-[#1b55f5] text-[#1b55f5]'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <History className="size-4 shrink-0" aria-hidden="true" />
          <span>History</span>
        </button>
      </div>

      {activeTab === 'overview' ? (
        <section
          aria-label="Person analytics overview"
          className="min-h-0 min-w-0 flex-1 overflow-y-auto pr-1"
        >
          <PersonAnalyticsDashboard
            onViewHistory={() => setActiveTab('history')}
          />
        </section>
      ) : (
        <section
          aria-label="Person detection history"
          className="min-h-0 min-w-0 flex-1 overflow-y-auto pr-1"
        >
          <DetectionEventHistory
            defaultEventType="person_detected"
            lockEventType={true}
            title="Person Analytical Events"
            subtitle="Historical person detections and analytical events across cameras."
          />
        </section>
      )}
    </div>
  );
};
