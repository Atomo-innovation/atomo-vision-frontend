import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Camera, Car, ShieldAlert, Activity, AlertTriangle } from 'lucide-react';

import { DetectionEventHistory } from '@/features/cameras/history/components/detection-event-history';
import { getDetectionEvents } from '@/features/cameras/history/api/get-detection-events';
import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import { DashboardCameraMap } from './dashboard-camera-map';
import { getFaceClusters } from '@/features/face-recognition/api/get-face-events';
import { api } from '@/lib/api-client';

const DASHBOARD_REFRESH_MS = 3000;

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
  const camerasQuery = useAdoptedCameras({
    queryConfig: {
      refetchInterval: 5000,
      refetchIntervalInBackground: false,
    },
  });

  const numberPlateCountQuery = useQuery({
    queryKey: ['dashboard', 'vehicle-detection-count'],
    queryFn: getTodayNumberPlateCount,
    refetchInterval: DASHBOARD_REFRESH_MS,
    refetchIntervalInBackground: false,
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
    refetchInterval: DASHBOARD_REFRESH_MS,
    refetchIntervalInBackground: false,
  });

  const knownFaceRecognizedCount = knownFaceCountQuery.data ?? 0;

  const numberPlateDetectionCount = numberPlateCountQuery.data ?? 0;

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
        <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="flex items-center gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
              <Camera className="size-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Cameras</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white">{totalCameras}</h3>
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
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white">{onlineCameras}</h3>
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
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white">{offlineCameras}</h3>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
              <Car className="size-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Vehicle Detection</h3>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-4xl font-extrabold text-slate-900 dark:text-white">{numberPlateDetectionCount}</span>
            <span className="text-sm font-medium text-slate-500">vehicles detected today</span>
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
              <ShieldAlert className="size-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Suspected Person</h3>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-4xl font-extrabold text-slate-900 dark:text-white">{knownFaceRecognizedCount}</span>
            <span className="text-sm font-medium text-slate-500">known faces recognized</span>
          </div>
        </div>
      </div>

      <section
        aria-label="Camera map and detection events"
        className="grid min-w-0 grid-cols-1 items-stretch gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
      >
        <DashboardCameraMap />
        <div className="min-w-0">
          <DetectionEventHistory />
        </div>
      </section>
    </div>
  );
};
