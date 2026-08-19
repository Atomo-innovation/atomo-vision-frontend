import { useMutation } from '@tanstack/react-query';
import axios from 'axios';

export type JoinMasterInput = {
  masterIp: string;
  device_name: string;
  dns: string;
  role: string;
  ip: string;
  mac?: string;
  port?: number;
};

export const joinMaster = async (data: JoinMasterInput): Promise<any> => {
  const { masterIp, ...dto } = data;
  
  // Notice we use raw axios here to send directly to the discovered master's IP
  const response = await axios.post(`http://${masterIp}:8000/v1/device-role/devices/join`, {
    dto
  });
  
  return response.data;
};

export const useJoinMaster = () => {
  return useMutation({
    mutationFn: joinMaster,
  });
};
