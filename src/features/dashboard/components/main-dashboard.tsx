import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Camera, Car, ShieldAlert, Activity, AlertTriangle, RefreshCw } from 'lucide-react';

import { DetectionEventHistory } from '@/features/cameras/history/components/detection-event-history';
import { getDetectionEvents } from '@/features/cameras/history/api/get-detection-events';
import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import { DashboardCameraMap } from './dashboard-camera-map';
import { getFaceClusters } from '@/features/face-recognition/api/get-face-events';
import { api } from '@/lib/api-client';

const getLocalDayStart = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}T00:00:00`;
};

const getTodayNumberPlateCount = async (): Promise<number> => {
  const result = await getDetectionEvents({
    event_type: 'number_plate_detected',
    created_from: getLocalDayStart(),
    page: 1,
    page_size: 1,
  });

  return Number.isFinite(result.total) ? result.total : 0;
};

const getTodayKnownFaceCount = async (): Promise<number> => {
  // Count recognition occurrences (events), not unique people/profiles.
  // Only count events that resolve to a currently named person profile.
  const clusters = await getFaceClusters();
  const normalizeId = (value: string) =>
    value.trim().replace(/^b['"]/, '').replace(/['"]$/, '').replace(/-/g, '').toLowerCase();
  const namedPersonIds = new Set(
    clusters
      .filter((cluster) => {
        const name = String(cluster.name ?? '').trim();
        return cluster.type === 'person' &&
          !!name &&
          name.toLowerCase() !== 'unknown' &&
          !/^profile\s+\d+$/i.test(name);
      })
      .map((cluster) => normalizeId(cluster.id)),
  );

  const fromTime = getLocalDayStart();
  let pageNumber = 1;
  let recognizedCount = 0;
  const pageSize = 100;

  while (true) {
    const rows = await api.get<Array<{
      event_id?: string;
      object_identifier?: string | null;
      attributes?: Record<string, unknown> | null;
    }>>('/face-recognition/events', {
      params: {
        from_time: fromTime,
        page_size: pageSize,
        page_number: pageNumber,
      },
    });
    if (!Array.isArray(rows) || rows.length === 0) break;

    for (const row of rows) {
      const attributes = row.attributes ?? {};
      const clusterId = [
        attributes.face_cluster_id,
        attributes.person_cluster_id,
        attributes.cluster_id,
        row.object_identifier,
      ].find((value) => typeof value === 'string' && value.trim()) as string | undefined;
      if (clusterId && namedPersonIds.has(normalizeId(clusterId))) {
        recognizedCount += 1;
      }
    }

    if (rows.length < pageSize) break;
    pageNumber += 1;
  }

  return recognizedCount;
};

export const MainDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'history'>('overview');
  const camerasQuery = useAdoptedCameras({
    queryConfig: {
      refetchInterval: 5000,
      refetchIntervalInBackground: false,
    },
  });

  const numberPlateCountQuery = useQuery({
    queryKey: ['dashboard', 'vehicle-detection-count'],
    queryFn: getTodayNumberPlateCount,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const cameras = camerasQuery.data ?? [];
  const totalCameras = cameras.length;
  const onlineCameras = cameras.filter(
    (camera) => camera.cameraStatus?.toLowerCase() === 'online',
  ).length;
  const offlineCameras = Math.max(0, totalCameras - onlineCameras);

  const knownFaceCountQuery = useQuery({
    queryKey: ['dashboard', 'known-face-recognition-count'],
    queryFn: getTodayKnownFaceCount,
    refetchInterval: 3000,
    refetchIntervalInBackground: false,
  });

  const knownFaceRecognizedCount = knownFaceCountQuery.data ?? 0;

  const numberPlateDetectionCount = numberPlateCountQuery.data ?? 0;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden p-4">
      <div className="shrink-0 flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Dashboard
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Overview of system status and detections.
        </p>
      </div>

      <div className="shrink-0 flex items-center gap-2 border-b border-slate-200 dark:border-white/10">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          onClick={() => setActiveTab('overview')}
          className={`border-b-2 px-4 py-2 text-sm font-semibold transition-colors ${activeTab === 'overview' ? 'border-[#1b55f5] text-[#1b55f5]' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
        >
          Overview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          onClick={() => setActiveTab('history')}
          className={`border-b-2 px-4 py-2 text-sm font-semibold transition-colors ${activeTab === 'history' ? 'border-[#1b55f5] text-[#1b55f5]' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
        >
          History
        </button>
      </div>

      {activeTab === 'overview' ? (
      <>
      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-3 overflow-hidden lg:grid-cols-2">
        <section aria-label="Camera locations" className="flex min-h-0 min-w-0 flex-col">
          <DashboardCameraMap />
        </section>

        <section aria-label="Dashboard analytics" className="flex min-h-0 min-w-0 flex-col gap-4 overflow-hidden">
          <div className="flex min-h-0 flex-col gap-2">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2 dark:border-white/10">
              <Camera className="size-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-sm font-bold tracking-wide text-slate-800 dark:text-slate-100">Camera Information</h2>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="flex min-h-[104px] min-w-0 flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
                <div className="flex size-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400"><Camera className="size-5" /></div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Cameras</p>
                  <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-blue-50 px-2 py-0.5 text-sm font-bold tabular-nums text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">{totalCameras}</span>
                </div>
              </div>
              <div className="flex min-h-[104px] min-w-0 flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
                <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"><Activity className="size-5" /></div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Online Cameras</p>
                  <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-emerald-50 px-2 py-0.5 text-sm font-bold tabular-nums text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{onlineCameras}</span>
                </div>
              </div>
              <div className="flex min-h-[104px] min-w-0 flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
                <div className="flex size-9 items-center justify-center rounded-lg bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400"><AlertTriangle className="size-5" /></div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Offline Cameras</p>
                  <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-red-50 px-2 py-0.5 text-sm font-bold tabular-nums text-red-700 dark:bg-red-500/10 dark:text-red-300">{offlineCameras}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex min-h-0 flex-col gap-2">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2 dark:border-white/10">
              <Activity className="size-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-sm font-bold tracking-wide text-slate-800 dark:text-slate-100">Detection Analytics</h2>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex min-h-[112px] min-w-0 flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400"><Car className="size-5" /></div>
                  <h3 className="min-w-0 text-sm font-bold text-slate-900 dark:text-white">Vehicle Detection</h3>
                  <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-indigo-50 px-2 py-0.5 text-sm font-bold tabular-nums text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">{numberPlateDetectionCount}</span>
                </div>
                <button
                  type="button"
                  onClick={() => numberPlateCountQuery.refetch()}
                  disabled={numberPlateCountQuery.isFetching}
                  className="inline-flex w-fit items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                >
                  <RefreshCw className={`size-3.5 ${numberPlateCountQuery.isFetching ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
              <div className="flex min-h-[112px] min-w-0 flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400"><ShieldAlert className="size-5" /></div>
                  <h3 className="min-w-0 text-sm font-bold text-slate-900 dark:text-white">Suspected Person</h3>
                  <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-rose-50 px-2 py-0.5 text-sm font-bold tabular-nums text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{knownFaceRecognizedCount}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Known faces recognized today</p>
              </div>
            </div>
          </div>
        </section>
      </div>
      </>
      ) : (
        <section aria-label="Detection history" className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <DetectionEventHistory />
        </section>
      )}
    </div>
  );
};
