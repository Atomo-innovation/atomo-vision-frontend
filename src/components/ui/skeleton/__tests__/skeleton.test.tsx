import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';

import {
  AppSkeletonTheme,
  CameraCardSkeleton,
  CameraGridSkeleton,
  DetectionEventDetailModalSkeleton,
  DetectionEventHistorySkeleton,
  DeviceCardSkeleton,
  DeviceGridSkeleton,
  DeviceHealthDetailSkeleton,
  DeviceTableSkeleton,
  RecentEventsListSkeleton,
  SettingsFormSkeleton,
  SetupWizardSkeleton,
  Skeleton,
  SnapshotGallerySkeleton,
} from '../skeleton';

describe('Universal Loading Skeletons', () => {
  it('renders base Skeleton inside AppSkeletonTheme', () => {
    render(
      <AppSkeletonTheme>
        <div data-testid="base-skeleton">
          <Skeleton width={100} height={20} />
        </div>
      </AppSkeletonTheme>,
    );
    expect(screen.getByTestId('base-skeleton')).toBeInTheDocument();
  });

  it('renders CameraCardSkeleton and CameraGridSkeleton with various density modes', () => {
    render(
      <div>
        <CameraCardSkeleton data-testid="compact-card" densityMode="compact" />
        <CameraGridSkeleton
          count={4}
          densityMode="comfortable"
          data-testid="camera-grid"
        />
      </div>,
    );
    expect(screen.getByTestId('compact-card')).toBeInTheDocument();
    expect(screen.getByTestId('camera-grid')).toBeInTheDocument();
  });

  it('renders RecentEventsListSkeleton', () => {
    render(<RecentEventsListSkeleton count={3} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('renders DeviceCardSkeleton, DeviceGridSkeleton, and DeviceTableSkeleton', () => {
    render(
      <div>
        <DeviceCardSkeleton data-testid="device-card" />
        <DeviceGridSkeleton count={2} data-testid="device-grid" />
        <DeviceTableSkeleton rows={4} data-testid="device-table" />
      </div>,
    );
    expect(screen.getByTestId('device-card')).toBeInTheDocument();
    expect(screen.getByTestId('device-grid')).toBeInTheDocument();
    expect(screen.getByTestId('device-table')).toBeInTheDocument();
  });

  it('renders DeviceHealthDetailSkeleton with 4 metric gauges', () => {
    render(<DeviceHealthDetailSkeleton />);
    expect(screen.getByText('CPU USAGE')).toBeInTheDocument();
    expect(screen.getByText('NPU USAGE')).toBeInTheDocument();
    expect(screen.getByText('RAM')).toBeInTheDocument();
    expect(screen.getByText('TEMPERATURE')).toBeInTheDocument();
  });

  it('renders DetectionEventHistorySkeleton and DetectionEventDetailModalSkeleton', () => {
    render(
      <div>
        <DetectionEventHistorySkeleton
          rows={3}
          data-testid="event-history-skeleton"
        />
        <DetectionEventDetailModalSkeleton data-testid="event-modal-skeleton" />
      </div>,
    );
    expect(screen.getByTestId('event-history-skeleton')).toBeInTheDocument();
    expect(screen.getByTestId('event-modal-skeleton')).toBeInTheDocument();
  });

  it('renders SettingsFormSkeleton and SetupWizardSkeleton', () => {
    render(
      <div>
        <SettingsFormSkeleton fields={4} data-testid="settings-form-skeleton" />
        <SetupWizardSkeleton data-testid="setup-wizard-skeleton" />
      </div>,
    );
    expect(screen.getByTestId('settings-form-skeleton')).toBeInTheDocument();
    expect(screen.getByTestId('setup-wizard-skeleton')).toBeInTheDocument();
  });

  it('renders SnapshotGallerySkeleton', () => {
    render(
      <SnapshotGallerySkeleton count={4} data-testid="snapshot-gallery" />,
    );
    expect(screen.getByTestId('snapshot-gallery')).toBeInTheDocument();
  });
});
