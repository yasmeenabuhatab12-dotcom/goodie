import express from 'express';
import cors from 'cors';
import { authRouter } from './routes/auth.js';
import { bagsRouter } from './routes/bags.js';
import { ordersRouter } from './routes/orders.js';
import { vendorRouter } from './routes/vendor.js';
import { adminRouter } from './routes/admin.js';
import { vendorsRouter } from './routes/vendors.js';
import { cronRouter } from './routes/cron.js';
import { uploadsRouter } from './routes/uploads.js';
import { statsRouter } from './routes/stats.js';
import { optionalAuth } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';

export function createApp() {
  const app = express();
  app.use(cors());
  if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
    app.use((req, res, next) => {
      const t = Date.now();
      res.on('finish', () => console.log(`${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${Date.now() - t}ms`));
      next();
    });
  }
  app.use('/api/uploads', uploadsRouter); // has its own larger body limit
  app.use(express.json({ limit: '100kb' }));
  app.use(optionalAuth);
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRouter);
  app.use('/api/bags', bagsRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/vendor', vendorRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/vendors', vendorsRouter);
  app.use('/api/cron', cronRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api', notFoundHandler);
  app.use(errorHandler);
  return app;
}
