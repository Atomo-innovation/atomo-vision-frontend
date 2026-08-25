/// <reference types="vitest" />
/// <reference types="vite/client" />

import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';

import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import viteTsconfigPaths from 'vite-tsconfig-paths';

const SKIP_IFACE = /^(docker|br-|veth|virbr|cni|flannel|lo$)/i;

const lanInterface = () => {
  const interfaces = os.networkInterfaces();
  const found: { name: string; ip: string; mac: string }[] = [];

  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!addrs || SKIP_IFACE.test(name)) continue;

    for (const addr of addrs) {
      const family = addr.family === 'IPv4' || addr.family === 4;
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

const currentDevicePlugin = (): Plugin => {
  const getBody = (req: IncomingMessage): Promise<any> => {
    return new Promise((resolve) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk.toString();
      });
      req.on('end', () => {
        try {
          resolve(body ? JSON.parse(body) : {});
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
      res.end(JSON.stringify(data));
    };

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
      roleState.has_role = true;
      roleState.role = body?.role || 'standalone';
      roleState.dns = body?.dns || '';

      const { ip, mac } = lanInterface();
      const hostname = os.hostname();
      const existingIdx = registryDevices.findIndex((d) => d.dns === body?.dns);
      const devItem = {
        device_name: body?.device_name || hostname,
        dns: body?.dns || `${hostname.toLowerCase()}.local`,
        ip: body?.ip || ip,
        role: body?.role || 'standalone',
        mac: mac || '',
        added_at: new Date().toISOString(),
      };
      if (existingIdx >= 0) {
        registryDevices[existingIdx] = devItem;
      } else {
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
        body?.dns || `client-${Date.now().toString(36)}.local`;
      const newDevice = {
        device_name: body?.device_name || 'Client Device',
        dns: assignedDns,
        ip: body?.ip || '127.0.0.1',
        role: body?.role || 'client',
        mac: body?.mac || '',
        port: body?.port || 8000,
        added_at: new Date().toISOString(),
      };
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

const detectionWebSocketPlugin = (): Plugin => {
  return {
    name: 'detection-websocket-server',
    configureServer(server) {
      if (!server.httpServer) return;

      import('ws').then(({ WebSocketServer, WebSocket }) => {
        const wss = new WebSocketServer({ noServer: true });

        server.httpServer?.on('upgrade', (req, socket, head) => {
          const pathname = req.url
            ? new URL(req.url, 'http://localhost').pathname
            : '';
          if (pathname === '/ws/detections' || pathname === '/ws') {
            wss.handleUpgrade(req, socket, head, (ws) => {
              wss.emit('connection', ws, req);
            });
          }
        });

        wss.on('connection', (ws) => {
          const subscriptions = new Set<string>();

          ws.on('message', (message) => {
            try {
              const data = JSON.parse(message.toString());
              if (
                data.action === 'subscribe' &&
                Array.isArray(data.camera_ids)
              ) {
                data.camera_ids.forEach((id: string) =>
                  subscriptions.add(String(id)),
                );
                ws.send(
                  JSON.stringify({
                    type: 'subscription_ack',
                    subscribed_cameras: Array.from(subscriptions),
                    timestamp: Date.now(),
                  }),
                );
              } else if (
                data.action === 'unsubscribe' &&
                Array.isArray(data.camera_ids)
              ) {
                data.camera_ids.forEach((id: string) =>
                  subscriptions.delete(String(id)),
                );
                ws.send(
                  JSON.stringify({
                    type: 'subscription_ack',
                    subscribed_cameras: Array.from(subscriptions),
                    timestamp: Date.now(),
                  }),
                );
              } else if (
                data.action === 'set_subscriptions' &&
                Array.isArray(data.camera_ids)
              ) {
                subscriptions.clear();
                data.camera_ids.forEach((id: string) =>
                  subscriptions.add(String(id)),
                );
                ws.send(
                  JSON.stringify({
                    type: 'subscription_ack',
                    subscribed_cameras: Array.from(subscriptions),
                    timestamp: Date.now(),
                  }),
                );
              } else if (data.action === 'ping') {
                ws.send(
                  JSON.stringify({
                    type: 'pong',
                    timestamp: Date.now(),
                  }),
                );
              }
            } catch {
              // ignore malformed message
            }
          });

          let frameId = 1;
          const interval = setInterval(() => {
            if (ws.readyState !== WebSocket.OPEN) {
              clearInterval(interval);
              return;
            }
            if (subscriptions.size === 0) return;

            const now = Date.now();
            subscriptions.forEach((cameraId) => {
              const isPerson = Math.random() > 0.35;
              const detections = isPerson
                ? [
                    {
                      detection_id: `det-${frameId}-1`,
                      class_name: 'person',
                      confidence: 0.94 + Math.random() * 0.05,
                      bbox: {
                        x_min: 0.25 + Math.sin(frameId * 0.1) * 0.05,
                        y_min: 0.2 + Math.cos(frameId * 0.1) * 0.03,
                        x_max: 0.55 + Math.sin(frameId * 0.1) * 0.05,
                        y_max: 0.8 + Math.cos(frameId * 0.1) * 0.03,
                      },
                    },
                  ]
                : [];

              ws.send(
                JSON.stringify({
                  camera_id: cameraId,
                  frame_id: frameId++,
                  frame_timestamp: now,
                  detections,
                }),
              );
            });
          }, 1200);

          ws.on('close', () => {
            clearInterval(interval);
            subscriptions.clear();
          });
        });
      });
    },
  };
};

const mediaMtxTarget =
  process.env.VITE_APP_MEDIAMTX_URL ||
  process.env.VITE_MEDIAMTX_URL ||
  process.env.VITE_APP_STREAM_SERVER_URL ||
  'http://localhost:8889';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    viteTsconfigPaths(),
    currentDevicePlugin(),
    detectionWebSocketPlugin(),
  ],
  server: {
    port: 5173,
    host: true,
    // Proxy API calls to FastAPI and MediaMTX (port 8889) — avoids CORS & origin rejection.
    proxy: {
      '/v1': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      // Realtime AI detection WebSocket endpoint (FastAPI)
      '/ws': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        ws: true,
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
      },
      // Realtime AI detection WebSocket endpoint (FastAPI)
      '/ws': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        ws: true,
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
      include: ['src/**'],
    },
  },
  optimizeDeps: { exclude: ['fsevents'] },
  build: {
    rollupOptions: {
      external: ['fs/promises'],
      output: {
        experimentalMinChunkSize: 3500,
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (
              id.includes('react') ||
              id.includes('react-dom') ||
              id.includes('react-router')
            ) {
              return 'vendor-react';
            }
            if (id.includes('@tanstack') || id.includes('axios')) {
              return 'vendor-query';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
          }
        },
      },
    },
  },
});
