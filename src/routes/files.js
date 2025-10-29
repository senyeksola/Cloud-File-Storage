import { Router } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import path from 'path';
import { getDb } from '../config/db.js';
import { authRequired, signDownloadToken, verifyDownloadToken } from '../middleware/auth.js';
import { saveStream, getStream, removeObject } from '../services/storage.js';
import mime from 'mime-types';
import { Readable } from 'stream';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });
const router = Router();

router.post('/upload', authRequired, upload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'file is required' });
    const ext = path.extname(file.originalname);
    const key = `${req.user.id}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    const saved = await saveStream({ stream: ReadableFromBuffer(file.buffer), key, contentType: file.mimetype });
    const db = getDb();
    const result = db.prepare(
      'INSERT INTO files (user_id, original_name, storage_key, mime, size) VALUES (?,?,?,?,?)'
    ).run(req.user.id, file.originalname, saved.location, file.mimetype, file.size);
    return res.json({ id: result.lastInsertRowid });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'upload failed' });
  }
});

router.get('/list', authRequired, async (req, res) => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT id, original_name, size, created_at FROM files WHERE user_id=? ORDER BY created_at DESC').all(req.user.id);
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'list failed' });
  }
});

router.get('/download/:id', authRequired, async (req, res) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const f = db.prepare('SELECT * FROM files WHERE id=? AND user_id=?').get(id, req.user.id);
    if (!f) return res.status(404).json({ error: 'Not found' });
    const stream = await getStream(f.storage_key);
    const type = f.mime || mime.lookup(f.original_name) || 'application/octet-stream';
    res.setHeader('Content-Type', type);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(f.original_name)}"`);
    stream.pipe(res);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'download failed' });
  }
});

router.delete('/:id', authRequired, async (req, res) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const f = db.prepare('SELECT * FROM files WHERE id=? AND user_id=?').get(id, req.user.id);
    if (!f) return res.status(404).json({ error: 'Not found' });
    await removeObject(f.storage_key);
    db.prepare('DELETE FROM files WHERE id=?').run(id);
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'delete failed' });
  }
});

router.post('/share/:id', authRequired, async (req, res) => {
  const { id } = req.params;
  const ttl = Math.min(Number(req.body.ttl || 600), 86400);
  const token = signDownloadToken(`${id}` , ttl);
  res.json({ url: `/api/files/shared?token=${token}` });
});

router.get('/shared', async (req, res) => {
  try {
    const { token } = req.query;
    const payload = verifyDownloadToken(token);
    const id = payload.fid;
    const db = getDb();
    const f = db.prepare('SELECT * FROM files WHERE id=?').get(id);
    if (!f) return res.status(404).json({ error: 'Not found' });
    const stream = await getStream(f.storage_key);
    const type = f.mime || 'application/octet-stream';
    res.setHeader('Content-Type', type);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(f.original_name)}"`);
    stream.pipe(res);
  } catch (e) {
    console.error(e);
    res.status(401).json({ error: 'Invalid or expired link' });
  }
});

function ReadableFromBuffer(buf){
  const r = new Readable();
  r.push(buf);
  r.push(null);
  return r;
}

export default router;
