import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Camera,
  Car,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import React, { useState } from 'react';

import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import { searchDetectionEvents } from '@/features/cameras/history/api/get-detection-events';
import { DetectionEventHistory } from '@/features/cameras/history/components/detection-event-history';
import { getFaceClusters } from '@/features/face-recognition/api/get-face-events';
import { api } from '@/lib/api-client';

import { DashboardCameraMap } from './dashboard-camera-map';

const getLocalDayStart = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}T00:00:00`;
};

const VEHICLE_PAGE_SIZE = 100; // the search endpoint's maximum
const MAX_VEHICLE_PAGES = 100; // safety stop: 10,000 rows

const getTodayVehicleCount = async (): Promise<number> => {
  // The slave sends vehicle_detected events, one row per vehicle per frame.
  // A vehicle seen on several frames keeps its tracking_id, so count
  // distinct (job_id, tracking_id) pairs: each vehicle once.
  const createdFrom = getLocalDayStart();
  const vehicles = new Set<string>();

  for (let page = 1; page <= MAX_VEHICLE_PAGES; page += 1) {
    const result = await searchDetectionEvents({
      event_type: 'vehicle_detected',
      created_from: createdFrom,
      page,
      page_size: VEHICLE_PAGE_SIZE,
    });
    for (const row of result.items) {
      vehicles.add(
        row.tracking_id
          ? `${row.job_id ?? row.camera_id ?? ''}|${row.tracking_id}`
          : `object|${row.object_id ?? row.event_id}`,
      );
    }
    if (
      result.items.length < VEHICLE_PAGE_SIZE ||
      page * VEHICLE_PAGE_SIZE >= result.total
    ) {
      break;
    }
  }

  return vehicles.size;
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
    queryFn: getTodayVehicleCount,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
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
        <section aria-label="Dashboard analytics" className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden">
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <div className="flex shrink-0 items-center gap-2 border-b border-slate-200 pb-2 dark:border-white/10">
              <Camera className="size-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-bold tracking-wide text-slate-800 dark:text-slate-100">Camera Information</h2>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="flex min-h-0 min-w-0 flex-col justify-between gap-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
                <div className="flex items-center gap-2.5">
                  <Camera className="size-6 shrink-0 text-blue-600 dark:text-blue-400" />
                  <p className="text-base font-semibold text-slate-700 dark:text-slate-200">Total Cameras</p>
                </div>
                <div className="flex flex-1 items-center justify-center">
                  <div className="flex items-center gap-4 rounded-2xl bg-blue-50/80 px-6 py-4 dark:bg-blue-500/10">
                    <span className="text-5xl font-extrabold leading-none tabular-nums text-blue-700 dark:text-blue-300">{totalCameras}</span>
                    <span className="max-w-24 text-sm font-medium leading-snug text-blue-800/80 dark:text-blue-200/80">registered cameras</span>
                  </div>
                </div>
                <p className="text-xs font-medium text-slate-400 dark:text-slate-500">System-wide camera inventory</p>
              </div>
              <div className="flex min-h-0 min-w-0 flex-col justify-between gap-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
                <div className="flex items-center gap-2.5">
                  <Activity className="size-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <p className="text-base font-semibold text-slate-700 dark:text-slate-200">Online Cameras</p>
                </div>
                <div className="flex flex-1 items-center justify-center">
                  <div className="flex items-center gap-4 rounded-2xl bg-emerald-50/80 px-6 py-4 dark:bg-emerald-500/10">
                    <span className="text-5xl font-extrabold leading-none tabular-nums text-emerald-700 dark:text-emerald-300">{onlineCameras}</span>
                    <span className="max-w-24 text-sm font-medium leading-snug text-emerald-800/80 dark:text-emerald-200/80">online now</span>
                  </div>
                </div>
                <p className="text-xs font-medium text-slate-400 dark:text-slate-500">Currently reachable cameras</p>
              </div>
              <div className="flex min-h-0 min-w-0 flex-col justify-between gap-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="size-6 shrink-0 text-red-600 dark:text-red-400" />
                  <p className="text-base font-semibold text-slate-700 dark:text-slate-200">Offline Cameras</p>
                </div>
                <div className="flex flex-1 items-center justify-center">
                  <div className="flex items-center gap-4 rounded-2xl bg-red-50/80 px-6 py-4 dark:bg-red-500/10">
                    <span className="text-5xl font-extrabold leading-none tabular-nums text-red-700 dark:text-red-300">{offlineCameras}</span>
                    <span className="max-w-24 text-sm font-medium leading-snug text-red-800/80 dark:text-red-200/80">offline</span>
                  </div>
                </div>
                <p className="text-xs font-medium text-slate-400 dark:text-slate-500">Cameras currently unavailable</p>
              </div>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <div className="flex shrink-0 items-center gap-2 border-b border-slate-200 pb-2 dark:border-white/10">
              <Activity className="size-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-base font-bold tracking-wide text-slate-800 dark:text-slate-100">Detection Analytics</h2>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex min-h-0 min-w-0 flex-col justify-between gap-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Car className="size-6 shrink-0 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="min-w-0 text-base font-bold text-slate-900 dark:text-white">Vehicle Detection</h3>
                  <button
                    type="button"
                    onClick={() => numberPlateCountQuery.refetch()}
                    disabled={numberPlateCountQuery.isFetching}
                    aria-label="Refresh vehicle detection count"
                    className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                  >
                    <RefreshCw className={`size-3.5 ${numberPlateCountQuery.isFetching ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                </div>
                <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl bg-indigo-50/70 px-4 py-5 text-center dark:bg-indigo-500/10">
                  <span className="text-5xl font-extrabold leading-none tabular-nums text-indigo-700 dark:text-indigo-300">{numberPlateDetectionCount}</span>
                  <p className="text-sm font-medium text-indigo-900/75 dark:text-indigo-200/80">Vehicles detected today</p>
                </div>
                <p className="text-xs font-medium text-slate-400 dark:text-slate-500">Daily vehicle recognition count</p>
              </div>
              <div className="flex min-h-0 min-w-0 flex-col justify-between gap-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
                <div className="flex min-w-0 items-center gap-2.5">
                  <ShieldAlert className="size-6 shrink-0 text-rose-600 dark:text-rose-400" />
                  <h3 className="min-w-0 text-base font-bold text-slate-900 dark:text-white">Suspected Person</h3>
                </div>
                <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl bg-rose-50/70 px-4 py-5 text-center dark:bg-rose-500/10">
                  <span className="text-5xl font-extrabold leading-none tabular-nums text-rose-700 dark:text-rose-300">{knownFaceRecognizedCount}</span>
                  <p className="text-sm font-medium text-rose-900/75 dark:text-rose-200/80">Known faces recognized today</p>
                </div>
                <p className="text-xs font-medium text-slate-400 dark:text-slate-500">Daily person recognition count</p>
              </div>
            </div>
          </div>
        </section>

        <section aria-label="Camera locations" className="flex min-h-0 min-w-0 flex-col">
          <DashboardCameraMap />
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
