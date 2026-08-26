import React from 'react';

import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { CameraUILiveModal } from '@/features/cameras/live/components/camera-ui-live-modal';

type CameraLiveDialogProps = {
  camera: AdoptedCamera | null;
  open: boolean;
  onClose: () => void;
  onSwitchCamera: (camera: AdoptedCamera) => void;
  allCameras?: AdoptedCamera[];
};

export const CameraLiveDialog: React.FC<CameraLiveDialogProps> = ({
  camera,
  open,
  onClose,
  onSwitchCamera,
  allCameras,
}) => {
  return (
    <CameraUILiveModal
      camera={camera}
      open={open}
      onClose={onClose}
      onSwitchCamera={onSwitchCamera}
      allCameras={allCameras}
    />
  );
};
