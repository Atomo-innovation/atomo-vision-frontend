/// <reference types="vitest" />
/// <reference types="vite/client" />

import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';

import react from '@vitejs/plugin-react-oxc';
import { defineConfig, loadEnv, type Plugin, type PluginOption } from 'vite';

const SKIP_IFACE = /^(docker|br-|veth|virbr|cni|flannel|lo$)/i;

const lanInterface = () => {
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

const currentDevicePlugin = (): Plugin => {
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

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const mediaMtxTarget =
    env.VITE_APP_MEDIAMTX_URL ||
    env.VITE_MEDIAMTX_URL ||
    env.VITE_APP_STREAM_SERVER_URL ||
    process.env.VITE_APP_MEDIAMTX_URL ||
    process.env.VITE_MEDIAMTX_URL ||
    process.env.VITE_APP_STREAM_SERVER_URL ||
    'http://localhost:8889';

  const go2rtcTarget =
    env.VITE_APP_GO2RTC_URL ||
    env.VITE_GO2RTC_URL ||
    process.env.VITE_APP_GO2RTC_URL ||
    process.env.VITE_GO2RTC_URL ||
    'http://localhost:1984';

  const enableMocking =
    env.VITE_APP_ENABLE_API_MOCKING === 'true' ||
    process.env.VITE_APP_ENABLE_API_MOCKING === 'true';
  const plugins: PluginOption[] = [react()];
  if (enableMocking) {
    plugins.push(currentDevicePlugin());
  }

  return {
    base: './',
    resolve: { tsconfigPaths: true },
    plugins,
    server: {
      port: 5173,
      host: true,
      // Proxy API calls to FastAPI and MediaMTX (port 8889) — avoids CORS & origin rejection.
      proxy: {
        '/v1': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('error', (err, _req, res) => {
              if (res && 'writeHead' in res && !res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json' });
                res.end(
                  JSON.stringify({
                    code: 502,
                    detail:
                      'Cannot reach the backend server at http://localhost:8000. Ensure FastAPI is running.',
                    error: err?.message || 'Backend connection refused',
                  }),
                );
              }
            });
          },
        },
        // Realtime AI detection WebSocket endpoint (FastAPI)
        '/ws': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
          ws: true,
          configure: (proxy) => {
            proxy.on('error', (_err, _req, _res) => {
              // Silently handle WS proxy connection errors when backend WS is offline/reconnecting
            });
          },
        },
        // Dedicated proxy to MediaMTX server (WHEP on port 8889 / HLS on port 8888)
        '/mediamtx': {
          target: mediaMtxTarget,
          changeOrigin: true,
          ws: true,
          rewrite: (path) => path.replace(/^\/mediamtx/, ''),
          headers: {
            origin: mediaMtxTarget,
            Origin: mediaMtxTarget,
          },
          configure: (proxy) => {
            proxy.on('error', (err, _req, res) => {
              if (res && 'writeHead' in res && !res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json' });
                res.end(
                  JSON.stringify({
                    code: 502,
                    error: 'MediaMTX gateway unreachable',
                    message: `Cannot connect to MediaMTX at ${mediaMtxTarget}. ${err?.message || ''}`,
                  }),
                );
              }
            });
          },
        },
        // Dedicated proxy to go2rtc server
        '/go2rtc': {
          target: go2rtcTarget,
          changeOrigin: true,
          ws: true,
          rewrite: (path) => path.replace(/^\/go2rtc/, ''),
          headers: {
            origin: go2rtcTarget,
            Origin: go2rtcTarget,
          },
          configure: (proxy) => {
            proxy.on('error', (err, _req, res) => {
              if (res && 'writeHead' in res && !res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json' });
                res.end(
                  JSON.stringify({
                    code: 502,
                    error: 'go2rtc gateway unreachable',
                    message: `Cannot connect to go2rtc at ${go2rtcTarget}. ${err?.message || ''}`,
                  }),
                );
              }
            });
          },
        },
        // Backward-compatible /stream-api proxy routed to MediaMTX
        '/stream-api': {
          target: mediaMtxTarget,
          changeOrigin: true,
          ws: true,
          rewrite: (path) => path.replace(/^\/stream-api/, ''),
          headers: {
            origin: mediaMtxTarget,
            Origin: mediaMtxTarget,
          },
          configure: (proxy) => {
            proxy.on('error', (err, _req, res) => {
              if (res && 'writeHead' in res && !res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json' });
                res.end(
                  JSON.stringify({
                    code: 502,
                    error: 'MediaMTX gateway unreachable',
                    message: `Cannot connect to stream target at ${mediaMtxTarget}. ${err?.message || ''}`,
                  }),
                );
              }
            });
          },
        },
      },
    },
    preview: {
      port: 5173,
      host: true,
      proxy: {
        '/v1': {
          target: 'http://localhost:8000',
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('error', (err, _req, res) => {
              if (res && 'writeHead' in res && !res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json' });
                res.end(
                  JSON.stringify({
                    code: 502,
                    detail:
                      'Cannot reach the backend server at http://localhost:8000. Ensure FastAPI is running.',
                    error: err?.message || 'Backend connection refused',
                  }),
                );
              }
            });
          },
        },
        // Realtime AI detection WebSocket endpoint (FastAPI)
        '/ws': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
          ws: true,
          configure: (proxy) => {
            proxy.on('error', (_err, _req, _res) => {
              // Silently handle WS proxy connection errors when backend WS is offline/reconnecting
            });
          },
        },
        '/mediamtx': {
          target: mediaMtxTarget,
          changeOrigin: true,
          ws: true,
          rewrite: (path) => path.replace(/^\/mediamtx/, ''),
          headers: {
            origin: mediaMtxTarget,
            Origin: mediaMtxTarget,
          },
          configure: (proxy) => {
            proxy.on('error', (err, _req, res) => {
              if (res && 'writeHead' in res && !res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json' });
                res.end(
                  JSON.stringify({
                    code: 502,
                    error: 'MediaMTX gateway unreachable',
                    message: `Cannot connect to MediaMTX at ${mediaMtxTarget}. ${err?.message || ''}`,
                  }),
                );
              }
            });
          },
        },
        '/go2rtc': {
          target: go2rtcTarget,
          changeOrigin: true,
          ws: true,
          rewrite: (path) => path.replace(/^\/go2rtc/, ''),
          headers: {
            origin: go2rtcTarget,
            Origin: go2rtcTarget,
          },
          configure: (proxy) => {
            proxy.on('error', (err, _req, res) => {
              if (res && 'writeHead' in res && !res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json' });
                res.end(
                  JSON.stringify({
                    code: 502,
                    error: 'go2rtc gateway unreachable',
                    message: `Cannot connect to go2rtc at ${go2rtcTarget}. ${err?.message || ''}`,
                  }),
                );
              }
            });
          },
        },
        '/stream-api': {
          target: mediaMtxTarget,
          changeOrigin: true,
          ws: true,
          rewrite: (path) => path.replace(/^\/stream-api/, ''),
          headers: {
            origin: mediaMtxTarget,
            Origin: mediaMtxTarget,
          },
          configure: (proxy) => {
            proxy.on('error', (err, _req, res) => {
              if (res && 'writeHead' in res && !res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json' });
                res.end(
                  JSON.stringify({
                    code: 502,
                    error: 'MediaMTX gateway unreachable',
                    message: `Cannot connect to stream target at ${mediaMtxTarget}. ${err?.message || ''}`,
                  }),
                );
              }
            });
          },
        },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/testing/setup-tests.ts',
      exclude: ['**/node_modules/**', '**/e2e/**'],
      coverage: {
        provider: 'v8',
        include: ['src/**'],
      },
    },
    optimizeDeps: { exclude: ['fsevents'] },
    build: {
      rollupOptions: {
        external: ['fs/promises'],
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('@ngneat/falso')) {
                return 'vendor-falso';
              }
              if (id.includes('@mswjs') || id.includes('msw')) {
                return 'vendor-msw';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              if (id.includes('@tanstack') || id.includes('axios')) {
                return 'vendor-query';
              }
              if (
                id.includes('react-hook-form') ||
                id.includes('@hookform') ||
                id.includes('zod')
              ) {
                return 'vendor-forms';
              }
              if (id.includes('@radix-ui') || id.includes('@base-ui')) {
                return 'vendor-ui';
              }
              if (
                /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(
                  id,
                )
              ) {
                return 'vendor-react';
              }
            }
          },
        },
      },
    },
  };
});
