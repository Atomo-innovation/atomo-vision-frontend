/// <reference types="vitest" />
/// <reference types="vite/client" />

import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type PluginOption, type ProxyOptions } from 'vite';
import { currentDevicePlugin } from './vite-mock-plugin';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backendUpstream =
    env.BACKEND_UPSTREAM || process.env.BACKEND_UPSTREAM || '127.0.0.1:8000';
  const backendTarget = `http://${backendUpstream}`;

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

  const commonProxy: Record<string, string | ProxyOptions> = {
    '/api/v1': {
      target: backendTarget,
      changeOrigin: true,
      configure: (proxy) => {
        proxy.on('error', (err, _req, res) => {
          if (res && 'writeHead' in res && !res.headersSent) {
            res.writeHead(502, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                code: 502,
                detail: `Cannot reach the backend server at ${backendTarget}. Ensure FastAPI is running.`,
                error: err?.message || 'Backend connection refused',
              }),
            );
          }
        });
      },
    },
    '/ws': {
      target: backendTarget,
      changeOrigin: true,
      ws: true,
      configure: (proxy) => {
        proxy.on('error', (_err, _req, _res) => {
          // Silently handle WS proxy connection errors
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
  };

  return {
    base: './',
    resolve: { tsconfigPaths: true },
    plugins,
    server: {
      port: 5173,
      host: true,
      proxy: commonProxy,
    },
    preview: {
      port: 5173,
      host: true,
      proxy: commonProxy,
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
