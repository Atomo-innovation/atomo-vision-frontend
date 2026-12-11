/// <reference types="vitest" />
/// <reference types="vite/client" />

import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type PluginOption, type ProxyOptions } from 'vite';

/**
 * Normalizes a URL by ensuring it has the correct protocol and doesn't double up on http://
 */
const normalizeUrl = (url: string, defaultProtocol = 'http://'): string => {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `${defaultProtocol}${trimmed}`;
};

/**
 * Reusable helper to create a consistent proxy configuration with error handling.
 */
const createProxy = (
  target: string,
  serviceName: string,
  options: Omit<ProxyOptions, 'target'> = {}
): ProxyOptions => ({
  target,
  changeOrigin: true,
  ...options,
  configure: (proxy) => {
    proxy.on('error', (err, _req, res) => {
      // Silently handle WebSocket errors since they drop frequently during dev restarts
      if (options.ws && !res) return;

      if (res && 'writeHead' in res && !res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            code: 502,
            error: `${serviceName} unreachable`,
            message: `Cannot connect to ${serviceName} at ${target}. ${err?.message || ''}`,
          })
        );
      }
    });
  },
});

export default defineConfig(({ mode }) => {
  // Load env variables from .env files
  const env = loadEnv(mode, process.cwd(), '');

  // Helper to read env variables with fallback to process.env
  const getEnv = (key: string, fallback: string): string =>
    env[key] || process.env[key] || fallback;

  // Environment resolution
  const backendTarget = normalizeUrl(getEnv('BACKEND_UPSTREAM', '127.0.0.1:8000'));

  const mediaMtxTarget = normalizeUrl(
    env.VITE_APP_MEDIAMTX_URL ||
    env.VITE_MEDIAMTX_URL ||
    env.VITE_APP_STREAM_SERVER_URL ||
    process.env.VITE_APP_MEDIAMTX_URL ||
    process.env.VITE_MEDIAMTX_URL ||
    process.env.VITE_APP_STREAM_SERVER_URL ||
    'localhost:8889'
  );

  const go2rtcTarget = normalizeUrl(
    env.VITE_APP_GO2RTC_URL ||
    env.VITE_GO2RTC_URL ||
    process.env.VITE_APP_GO2RTC_URL ||
    process.env.VITE_GO2RTC_URL ||
    'localhost:1984'
  );

  const plugins: PluginOption[] = [react()];

  const commonProxy: Record<string, ProxyOptions> = {
    '/api/v1': createProxy(backendTarget, 'Backend Server'),
    '/ws': createProxy(backendTarget, 'WebSocket Server', { ws: true }),
    '/mediamtx': createProxy(mediaMtxTarget, 'MediaMTX Gateway', {
      ws: true,
      rewrite: (path) => path.replace(/^\/mediamtx/, ''),
      headers: { origin: mediaMtxTarget, Origin: mediaMtxTarget },
    }),
    '/go2rtc': createProxy(go2rtcTarget, 'go2rtc Gateway', {
      ws: true,
      rewrite: (path) => path.replace(/^\/go2rtc/, ''),
      headers: { origin: go2rtcTarget, Origin: go2rtcTarget },
    }),
    '/stream-api': createProxy(mediaMtxTarget, 'Stream API (MediaMTX)', {
      ws: true,
      rewrite: (path) => path.replace(/^\/stream-api/, ''),
      headers: { origin: mediaMtxTarget, Origin: mediaMtxTarget },
    }),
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
    // Maintained: Prevents Vite from crashing when optimizing this macOS-specific native module on Windows/Linux
    optimizeDeps: { exclude: ['fsevents'] },
    build: {
      rollupOptions: {
        // Maintained: Prevents Node internals like MSW dependencies from leaking into the frontend bundle
        external: ['fs/promises'],
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              // Minimal, maintainable chunking (avoiding over-optimization)
              if (id.includes('@tanstack') || id.includes('axios')) return 'vendor-query';
              if (id.includes('react-hook-form') || id.includes('@hookform') || id.includes('zod')) return 'vendor-forms';
              if (id.includes('@radix-ui') || id.includes('@base-ui') || id.includes('lucide-react')) return 'vendor-ui';
              if (id.includes('@ngneat/falso')) return 'vendor-falso';
              if (id.includes('@mswjs') || id.includes('msw')) return 'vendor-msw';
              if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'vendor-react';
            }
          },
        },
      },
    },
  };
});
