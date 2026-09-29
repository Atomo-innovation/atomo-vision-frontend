import { describe, expect, it } from 'vitest';

import { paths } from '@/config/paths';
import {
  DEVICE_ROLES,
  SETUP_ROLES,
  SETUP_STEPS,
  createCompanyId,
  createDeviceId,
} from '@/features/setup/config';

describe('Atomo Vision Core Smoke Tests', () => {
  it('loads setup steps configuration correctly', () => {
    expect(SETUP_STEPS).toBeDefined();
    expect(SETUP_STEPS.length).toBe(7);
    expect(SETUP_STEPS[0].key).toBe('device-role');
    expect(DEVICE_ROLES.length).toBeGreaterThan(0);
    expect(SETUP_ROLES.length).toBeGreaterThan(0);
  });

  it('verifies application paths are well-formed', () => {
    expect(paths.setup.login.getHref()).toBe('/setup/login');
    expect(paths.app.home.getHref()).toBe('/app/home');
    expect(paths.app.cameras.getHref()).toBe('/app/cameras');
    expect(paths.setup.deviceRole.getHref()).toBe('/setup/device-role');
  });

  it('generates unique setup entity identifiers', () => {
    const devId1 = createDeviceId();
    const devId2 = createDeviceId();
    expect(devId1).toMatch(/^dev_/);
    expect(devId1).not.toBe(devId2);

    const compId = createCompanyId();
    expect(compId).toMatch(/^cmp_/);
  });
});
