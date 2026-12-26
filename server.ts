import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import helmet from 'helmet';
import { apiRouter } from './src/server/api';
import { generalLimiter, corsMiddleware } from './src/server/security';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Trust proxy for reverse proxy environments
  app.set('trust proxy', 1);

  // Global security headers (disable CSP in dev so Vite client script can run)
  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );

  // CORS middleware
  app.use(corsMiddleware);

  // Parse JSON & URL-encoded payloads
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Health check (always public & unthrottled)
  app.get(['/health', '/api/health'], (_req, res) => {
    res.json({
      status: 'ok',
      mode: 'offline-local',
      externalApisEnabled: false,
      service: 'VEDIS Medical Safety Platform',
    });
  });

  // General rate limiting for local /api routes (no API keys required)
  app.use('/api', generalLimiter);

  // Mount local API routes
  app.use('/api', apiRouter);

  // Explicit JSON response for any unmatched API endpoints
  app.all(['/api/*', '/ai/*', '/prescriptions/*'], (_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  // Global error handling middleware for API routes - always returns JSON, never HTML
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    const isApiRoute =
      req.path.startsWith('/api') ||
      req.path.startsWith('/ai') ||
      req.path.startsWith('/prescriptions') ||
      req.url.startsWith('/api') ||
      req.url.startsWith('/ai') ||
      req.url.startsWith('/prescriptions');

    if (isApiRoute) {
      console.error('[VEDIS API Error]', err);
      res.status(err.status || 500).json({
        error: 'server_error',
        message: err?.message || 'Internal server error',
      });
      return;
    }
    next(err);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve static assets in production
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));

    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  if (process.env.NODE_ENV !== 'test') {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`[VEDIS] 100% Local Offline Clinical Server running on http://localhost:${PORT} (No API keys required)`);
    });
  }

  return app;
}

export default startServer();
