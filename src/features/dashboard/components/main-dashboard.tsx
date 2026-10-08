import React from 'react';
import { Camera, Car, ShieldAlert, Activity, AlertTriangle } from 'lucide-react';

import { DetectionEventHistory } from '@/features/cameras/history/components/detection-event-history';

const STATIC_DATA = {
  totalCameras: 120,
  onlineCameras: 105,
  offlineCameras: 15,
  vehiclesTracked: 42,
  criminalsDetected: 3,
};

export const MainDashboard: React.FC = () => {
  return (
    <div className="flex h-full flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Dashboard
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Overview of system status and detections.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Row 1: 3 cards */}
        <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="flex items-center gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
              <Camera className="size-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Cameras</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white">{STATIC_DATA.totalCameras}</h3>
            </div>
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="flex items-center gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <Activity className="size-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Online Cameras</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white">{STATIC_DATA.onlineCameras}</h3>
            </div>
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="flex items-center gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400">
              <AlertTriangle className="size-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Offline Cameras</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white">{STATIC_DATA.offlineCameras}</h3>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Row 2: 2 cards */}
        <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="mb-4 flex items-center gap-3">
             <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
              <Car className="size-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Vehicle Tracked Found</h3>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-4xl font-extrabold text-slate-900 dark:text-white">{STATIC_DATA.vehiclesTracked}</span>
            <span className="text-sm font-medium text-slate-500">vehicles today</span>
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="mb-4 flex items-center gap-3">
             <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
              <ShieldAlert className="size-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Criminal Person Detection</h3>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-4xl font-extrabold text-slate-900 dark:text-white">{STATIC_DATA.criminalsDetected}</span>
            <span className="text-sm font-medium text-slate-500">alerts today</span>
          </div>
        </div>
      </div>

      {/* Historical Detection Events */}
      <section aria-label="Detection Events" className="min-w-0">
        <DetectionEventHistory />
      </section>
    </div>
  );
};
