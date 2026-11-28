import { Router } from 'express';
import express from 'express';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { put } from '@vercel/blob';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { badRequest } from '../lib/errors.js';

/**
 * Image uploads for shop logos and bag photos.
 * The browser resizes the image first and sends it as a data URL.
 * Production: stored in Vercel Blob (BLOB_READ_WRITE_TOKEN). Local dev: saved to server/uploads.
 */
export const uploadsRouter = Router();
const LOCAL_DIR = path.resolve(process.cwd(), 'uploads');
const MAX_BYTES = 1_500_000;
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

uploadsRouter.use('/files', express.static(LOCAL_DIR, { maxAge: '30d', immutable: true }));

uploadsRouter.post('/', express.json({ limit: '3mb' }), requireAuth, requireRole('VENDOR', 'ADMIN'),
  validate(z.object({ dataUrl: z.string().min(30), kind: z.enum(['logo', 'bag']) })),
  async (req, res, next) => {
    try {
      const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(req.body.dataUrl);
      if (!m) throw badRequest('INVALID_IMAGE', 'Please upload a JPG, PNG or WebP image');
      const buf = Buffer.from(m[2], 'base64');
      if (buf.length > MAX_BYTES) throw badRequest('IMAGE_TOO_LARGE', 'Image is too large (max 1.5 MB)');
      const name = `${req.body.kind}-${randomUUID()}.${TYPES[m[1]]}`;
      let url: string;
      if (process.env.BLOB_READ_WRITE_TOKEN) {
        url = (await put(`goodie/${name}`, buf, { access: 'public', contentType: m[1], addRandomSuffix: false })).url;
      } else {
        await mkdir(LOCAL_DIR, { recursive: true });
        await writeFile(path.join(LOCAL_DIR, name), buf);
        url = `/api/uploads/files/${name}`;
      }
      res.status(201).json({ url });
    } catch (e) { next(e); }
  });

/** Accept our own upload paths or https links. */
export const imageUrl = z.string().max(500).regex(/^(https:\/\/\S+|\/api\/uploads\/files\/[\w.-]+)$/, 'Must be an uploaded image');
