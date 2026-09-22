import { useMutation } from '@tanstack/react-query';
import axios from 'axios';

import { api } from '@/lib/api-client';

export type JoinMasterInput = {
  masterIp: string;
  device_name: string;
  dns: string;
  role: string;
  ip: string;
  mac?: string;
  port?: number;
};

export const isLocalOrSameHost = (ip?: string): boolean => {
  if (!ip) return true;
  const clean = ip.trim().toLowerCase();
  if (
    clean === 'localhost' ||
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean === '0.0.0.0'
  ) {
    return true;
  }
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname.toLowerCase();
    if (clean === hostname) {
      return true;
    }
  }
  return false;
};

export const joinMaster = async (data: JoinMasterInput): Promise<any> => {
  const { masterIp, ...dto } = data;

  if (isLocalOrSameHost(masterIp)) {
    return api.post('/v1/device-role/devices/join', {
      ...dto,
      master_ip: masterIp,
    });
  }

  try {
    const response = await axios.post(
      `http://${masterIp}:8000/v1/device-role/devices/join`,
      dto,
      { timeout: 4000 },
    );
    return response.data;
  } catch {
    // If direct cross-origin call fails due to CORS or network, route through local node proxy
    return api.post('/v1/device-role/devices/join', {
      ...dto,
      master_ip: masterIp,
    });
  }
};

export const useJoinMaster = () => {
  return useMutation({
    mutationFn: joinMaster,
  });
};
