import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { defineConfig, Plugin } from 'vite';

function checkSpringBootBackend(targetUrl: string, timeoutMs = 250): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const req = http.get(
        `${targetUrl}/actuator/health`,
        {
          timeout: timeoutMs,
          headers: { 'x-vite-proxy-probe': '1' },
        },
        (res) => {
          res.resume();
          const serverHeader = String(res.headers['server'] || '').toLowerCase();
          const isLoopOrNginx =
            res.headers['x-vite-proxy-loop'] === '1' ||
            serverHeader.includes('nginx');
          resolve(!isLoopOrNginx && res.statusCode !== undefined && res.statusCode < 500);
        }
      );
      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });
      req.on('error', () => resolve(false));
    } catch {
      resolve(false);
    }
  });
}

function backendAvailabilityGuard(targetUrl: string): Plugin {
  let cachedOpen = false;
  let lastCheckedAt = 0;

  const refreshStatus = async (force = false) => {
    const now = Date.now();
    if (!force && now - lastCheckedAt < 5000) return cachedOpen;
    lastCheckedAt = now;
    cachedOpen = await checkSpringBootBackend(targetUrl);
    return cachedOpen;
  };

  return {
    name: 'backend-availability-guard',
    configureServer(server) {
      // Eagerly check backend status on startup
      void refreshStatus(true);

      server.middlewares.use(async (req, res, next) => {
        // Immediately break any probe/proxy loop back into Vite
        if (req.headers['x-vite-proxy-probe'] || req.headers['x-vite-proxy-hop']) {
          res.statusCode = 503;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('x-vite-proxy-loop', '1');
          res.end(JSON.stringify({ message: 'Backend server unavailable' }));
          return;
        }

        const url = req.url || '';
        const cleanUrl = url.split('?')[0];

        // Prevent missing hashed /assets/* requests from falling back to index.html (SyntaxError: '<')
        if (cleanUrl.startsWith('/assets/')) {
          const publicCandidate = path.join(__dirname, 'public', cleanUrl);
          if (!fs.existsSync(publicCandidate)) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/plain');
            res.end('Asset not found');
            return;
          }
        }

        if (!cleanUrl.startsWith('/api') && !cleanUrl.startsWith('/ws')) {
          return next();
        }

        const isUp = await refreshStatus();
        if (!isUp) {
          res.statusCode = 503;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ message: 'Backend server unavailable' }));
          return;
        }

        next();
      });

      // Post-hook runs after Vite registers its proxy upgrade listeners
      return () => {
        const httpServer = server.httpServer;
        if (!httpServer) return;

        const originalUpgradeListeners = httpServer.listeners('upgrade').slice();
        httpServer.removeAllListeners('upgrade');

        httpServer.on('upgrade', (req, socket, head) => {
          const url = req.url || '';
          if (url.startsWith('/ws')) {
            if (!cachedOpen || req.headers['x-vite-proxy-hop']) {
              socket.on('error', () => {});
              try {
                socket.write(
                  'HTTP/1.1 503 Service Unavailable\r\nContent-Type: application/json\r\nConnection: close\r\n\r\n{"message":"WebSocket backend unavailable"}'
                );
              } catch {
                // ignore write errors on closing socket
              }
              socket.destroy();
              void refreshStatus(true);
              return;
            }
          }

          for (const listener of originalUpgradeListeners) {
            listener.call(httpServer, req, socket, head);
          }
        });
      };
    },
  };
}

export default defineConfig(() => {
  const apiTarget = process.env.VITE_API_TARGET || 'http://localhost:8080';

  return {
    base: '/',
    plugins: [react(), tailwindcss(), backendAvailabilityGuard(apiTarget)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      chunkSizeWarningLimit: 700,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom', '@reduxjs/toolkit', 'react-redux'],
            'vendor-charts': ['recharts'],
            'vendor-motion': ['motion', 'lucide-react'],
          },
        },
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          headers: { 'x-vite-proxy-hop': '1' },
          configure: (proxy) => {
            proxy.on('error', (_err, _req, res) => {
              if (res && 'writeHead' in res && !res.headersSent) {
                res.writeHead(503, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ message: 'Backend server unavailable' }));
              }
            });
          },
        },
        '/ws': {
          target: apiTarget,
          ws: true,
          changeOrigin: true,
          headers: { 'x-vite-proxy-hop': '1' },
          configure: (proxy) => {
            proxy.on('error', (_err, _req, resOrSocket) => {
              if (resOrSocket && 'writeHead' in resOrSocket && !resOrSocket.headersSent) {
                resOrSocket.writeHead(503, { 'Content-Type': 'application/json' });
                resOrSocket.end(JSON.stringify({ message: 'WebSocket backend unavailable' }));
              } else if (resOrSocket && 'destroy' in resOrSocket) {
                resOrSocket.destroy();
              }
            });
          },
        },
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
