import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import type { Plugin } from 'vite';

const SKIP_IFACE = /^(docker|br-|veth|virbr|cni|flannel|lo$)/i;

export const lanInterface = () => {
  const interfaces = os.networkInterfaces();
  const found: { name: string; ip: string; mac: string }[] = [];

  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!addrs || SKIP_IFACE.test(name)) continue;

    for (const addr of addrs) {
      const family = addr.family === 'IPv4';
      if (!family || addr.internal) continue;
      found.push({ name, ip: addr.address, mac: addr.mac });
    }
  }

  const preferred =
    found.find((item) => /^(wl|en|eth|wlan)/i.test(item.name)) ??
    found.find((item) => /^(192\.168\.|10\.)/.test(item.ip)) ??
    found[0];

  return preferred ?? { ip: '127.0.0.1', mac: '' };
};

const currentDeviceFromHost = () => {
  const hostname = os.hostname();
  const { ip, mac } = lanInterface();
  const macId = mac && mac !== '00:00:00:00:00:00' ? mac.toUpperCase() : '';

  return {
    device_id: `host-${hostname}`,
    device_name: hostname,
    ip,
    dns: `${hostname.toLowerCase()}.local`,
    device_role: 'standalone',
    status: 'Active',
    serial_no: '',
    mac_id: macId,
  };
};

const roleState = {
  has_role: false,
  role: null as string | null,
  dns: '',
};

const registryDevices: Array<{
  device_name: string;
  dns: string;
  ip: string;
  role: string;
  mac?: string;
  added_at?: string;
  port?: number;
}> = [];

const sanitizePayload = (obj: any): any => {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizePayload);
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype')
      continue;
    clean[key] = sanitizePayload(value);
  }
  return clean;
};

export const currentDevicePlugin = (): Plugin => {
  const getBody = (req: IncomingMessage): Promise<any> => {
    return new Promise((resolve) => {
      let body = '';
      const MAX_BODY_SIZE = 1024 * 1024; // 1MB ceiling
      req.on('data', (chunk) => {
        body += chunk.toString();
        if (body.length > MAX_BODY_SIZE) {
          req.destroy();
          resolve({});
        }
      });
      req.on('end', () => {
        try {
          const parsed = body ? JSON.parse(body) : {};
          resolve(sanitizePayload(parsed));
        } catch {
          resolve(body);
        }
      });
    });
  };

  const handle = async (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ) => {
    const rawUrl = req.url || '';
    const url = rawUrl.split('?')[0];
    const method = req.method?.toUpperCase();

    const sendJson = (statusCode: number, data: any) => {
      res.statusCode = statusCode;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, PUT, DELETE, OPTIONS',
      );
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With',
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('X-XSS-Protection', '0');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.end(JSON.stringify(data));
    };

    // Preflight OPTIONS handling for CORS
    if (method === 'OPTIONS') {
      res.statusCode = 204;
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, PUT, DELETE, OPTIONS',
      );
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With',
      );
      res.setHeader('Access-Control-Max-Age', '86400');
      res.end();
      return;
    }

    // GET /v1/devices/current or /api/v1/devices/current
    if (
      method === 'GET' &&
      (url === '/v1/devices/current' || url === '/api/v1/devices/current')
    ) {
      const device = currentDeviceFromHost();
      if (roleState.has_role && roleState.role) {
        device.device_role = roleState.role;
      }
      sendJson(200, {
        code: 200,
        message: null,
        data: device,
      });
      return;
    }

    // GET /v1/device-role/role/status
    if (method === 'GET' && url === '/v1/device-role/role/status') {
      sendJson(200, {
        has_role: roleState.has_role,
        role: roleState.role,
        dns: roleState.dns,
      });
      return;
    }

    // GET /v1/device-role/role/defaults/:role (e.g. /v1/device-role/role/defaults/master)
    if (method === 'GET' && url.startsWith('/v1/device-role/role/defaults/')) {
      const role = url.replace('/v1/device-role/role/defaults/', '').trim();
      const { ip, mac } = lanInterface();
      const hostname = os.hostname();
      const dns = `${hostname.toLowerCase()}-${role || 'device'}.local`;
      sendJson(200, {
        device_name: hostname,
        dns,
        ip,
        mac: mac && mac !== '00:00:00:00:00:00' ? mac.toUpperCase() : '',
      });
      return;
    }

    // GET /v1/device-role/role/discover
    if (method === 'GET' && url === '/v1/device-role/role/discover') {
      const masters = registryDevices.filter((d) => d.role === 'master');
      sendJson(200, masters);
      return;
    }

    // POST /v1/device-role/role
    if (method === 'POST' && url === '/v1/device-role/role') {
      const body = await getBody(req);
      const allowedRoles = ['master', 'client', 'standalone'];
      const rawRole =
        typeof body?.role === 'string' ? body.role.toLowerCase() : 'standalone';
      const validatedRole = allowedRoles.includes(rawRole)
        ? rawRole
        : 'standalone';
      const sanitizedDns =
        typeof body?.dns === 'string'
          ? body.dns.replace(/[^a-zA-Z0-9._-]/g, '')
          : '';
      const sanitizedDeviceName =
        typeof body?.device_name === 'string'
          ? body.device_name.slice(0, 64)
          : '';

      roleState.has_role = true;
      roleState.role = validatedRole;
      roleState.dns = sanitizedDns;

      const { ip, mac } = lanInterface();
      const hostname = os.hostname();
      const existingIdx = registryDevices.findIndex(
        (d) => d.dns === sanitizedDns,
      );
      const devItem = {
        device_name: sanitizedDeviceName || hostname,
        dns: sanitizedDns || `${hostname.toLowerCase()}.local`,
        ip: (typeof body?.ip === 'string' && body.ip) || ip,
        role: validatedRole,
        mac: mac || '',
        added_at: new Date().toISOString(),
      };
      if (existingIdx >= 0) {
        registryDevices[existingIdx] = devItem;
      } else {
        if (registryDevices.length >= 100) {
          registryDevices.shift(); // Evict oldest to bound memory
        }
        registryDevices.push(devItem);
      }

      sendJson(200, {
        success: true,
        message: 'Role assigned successfully',
        data: roleState,
      });
      return;
    }

    // POST /v1/device-role/role/reset
    if (method === 'POST' && url === '/v1/device-role/role/reset') {
      roleState.has_role = false;
      roleState.role = null;
      roleState.dns = '';
      sendJson(200, {
        success: true,
        message: 'Role reset successfully',
      });
      return;
    }

    // GET /v1/device-role/devices
    if (method === 'GET' && url === '/v1/device-role/devices') {
      if (roleState.has_role && registryDevices.length === 0) {
        const { ip, mac } = lanInterface();
        const hostname = os.hostname();
        registryDevices.push({
          device_name: hostname,
          dns: roleState.dns || `${hostname.toLowerCase()}.local`,
          ip,
          role: roleState.role || 'standalone',
          mac: mac || '',
          added_at: new Date().toISOString(),
        });
      }
      sendJson(200, registryDevices);
      return;
    }

    // POST /v1/device-role/devices/join
    if (method === 'POST' && url === '/v1/device-role/devices/join') {
      const body = await getBody(req);
      const assignedDns =
        (typeof body?.dns === 'string' &&
          body.dns.replace(/[^a-zA-Z0-9._-]/g, '')) ||
        `client-${Date.now().toString(36)}.local`;
      const allowedRoles = ['master', 'client', 'standalone'];
      const rawRole =
        typeof body?.role === 'string' ? body.role.toLowerCase() : 'client';
      const role = allowedRoles.includes(rawRole) ? rawRole : 'client';

      const newDevice = {
        device_name:
          (typeof body?.device_name === 'string' &&
            body.device_name.slice(0, 64)) ||
          'Client Device',
        dns: assignedDns,
        ip: (typeof body?.ip === 'string' && body.ip) || '127.0.0.1',
        role,
        mac: (typeof body?.mac === 'string' && body.mac) || '',
        port:
          typeof body?.port === 'number' && body.port > 0 && body.port <= 65535
            ? body.port
            : 8000,
        added_at: new Date().toISOString(),
      };
      if (registryDevices.length >= 100) {
        registryDevices.shift();
      }
      registryDevices.push(newDevice);
      sendJson(200, {
        success: true,
        dns: assignedDns,
        message: 'Joined master successfully',
      });
      return;
    }

    // POST /v1/device-role/devices/remove
    if (method === 'POST' && url === '/v1/device-role/devices/remove') {
      const body = await getBody(req);
      const dns = typeof body === 'string' ? body : body?.dns;
      const idx = registryDevices.findIndex((d) => d.dns === dns);
      if (idx >= 0) {
        registryDevices.splice(idx, 1);
      }
      sendJson(200, {
        success: true,
        message: 'Device removed successfully',
      });
      return;
    }

    // GET /v1/devices/roles
    if (method === 'GET' && url === '/v1/devices/roles') {
      sendJson(200, [
        { id: 'master', name: 'Master', description: 'Central control unit' },
        {
          id: 'client',
          name: 'Client / Slave',
          description: 'Connected processing node',
        },
        {
          id: 'standalone',
          name: 'Standalone',
          description: 'Independent single unit',
        },
      ]);
      return;
    }

    // POST /v1/devices/registry
    if (method === 'POST' && url === '/v1/devices/registry') {
      const body = await getBody(req);
      if (registryDevices.length >= 100) {
        registryDevices.shift();
      }
      registryDevices.push({
        device_name: body?.name || 'Registered Device',
        dns: `${(body?.name || 'dev').toLowerCase().replace(/[^a-z0-9]/g, '-')}.local`,
        ip: body?.ip || '127.0.0.1',
        role: body?.deviceRole || 'standalone',
        mac: body?.macId || '',
        added_at: new Date().toISOString(),
      });
      sendJson(200, {
        success: true,
        message: 'Device registered successfully',
      });
      return;
    }

    next();
  };

  return {
    name: 'current-device-host',
    configureServer(server) {
      server.middlewares.use(handle);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle);
    },
  };
};
