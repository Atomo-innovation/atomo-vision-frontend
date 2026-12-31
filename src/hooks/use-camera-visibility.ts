import { useCallback, useMemo } from 'react';

import { useLocalStorage } from '@/hooks/use-local-storage';

export const HIDDEN_CAMERAS_STORAGE_KEY = 'atomo_hidden_camera_ids';

/**
 * Tracks cameras explicitly hidden from both Live Surveillance (/app/home)
 * and the Person Analytics dashboard (/app/dashboard/person-analytics).
 * Cameras default to visible (shown) unless their ID is present in this list.
 */
export const useCameraVisibility = () => {
  const [hiddenCameraIds, setHiddenCameraIds] = useLocalStorage<string[]>(
    HIDDEN_CAMERAS_STORAGE_KEY,
    [],
  );

  const hiddenCameraIdSet = useMemo(
    () => new Set(hiddenCameraIds),
    [hiddenCameraIds],
  );

  const isCameraVisible = useCallback(
    (cameraId: string) => !hiddenCameraIdSet.has(cameraId),
    [hiddenCameraIdSet],
  );

  const setCameraVisible = useCallback(
    (cameraId: string, visible: boolean) => {
      setHiddenCameraIds((previous) => {
        const next = new Set(previous);
        if (visible) {
          next.delete(cameraId);
        } else {
          next.add(cameraId);
        }
        return Array.from(next);
      });
    },
    [setHiddenCameraIds],
  );

  const toggleCameraVisibility = useCallback(
    (cameraId: string) => {
      const nextVisible = hiddenCameraIdSet.has(cameraId);
      setCameraVisible(cameraId, nextVisible);
      return nextVisible;
    },
    [hiddenCameraIdSet, setCameraVisible],
  );

  return {
    hiddenCameraIds,
    hiddenCameraIdSet,
    isCameraVisible,
    setCameraVisible,
    toggleCameraVisibility,
  };
};
