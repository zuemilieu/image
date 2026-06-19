const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const sharp = require('sharp');
const axios = require('axios');
const unzipper = require('unzipper');
const cheerio = require('cheerio');
const { parse: csvParse } = require('csv-parse/sync');
const archiver = require('archiver');
const { db, log } = require('./db');

const PORT = process.env.PORT || 5174;
const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));

const ACCEPTED = ['.jpg', '.jpeg', '.png', '.webp'];

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const base = path.basename(file.originalname, ext).replace(/[^a-z0-9_-]/gi, '_');
    cb(null, `${Date.now()}_${base}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });
const uploadAny = multer({ storage: multer.memoryStorage(), limits: { fileSize: 200 * 1024 * 1024 } });

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function perceptualHash(filePath) {
  try {
    const { data } = await sharp(filePath)
      .resize(8, 8, { fit: 'fill' })
      .grayscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const avg = data.reduce((a, b) => a + b, 0) / data.length;
    let bits = '';
    for (const v of data) bits += v >= avg ? '1' : '0';
    return parseInt(bits, 2).toString(16).padStart(16, '0');
  } catch {
    return null;
  }
}

async function ingestFile(absPath, originalName, sourceUrl = null) {
  const ext = path.extname(originalName).toLowerCase();
  if (!ACCEPTED.includes(ext)) {
    fs.unlinkSync(absPath);
    throw new Error('Unsupported file type: ' + ext);
  }
  const buf = fs.readFileSync(absPath);
  const hash = sha256(buf);
  const phash = await perceptualHash(absPath);
  const existing = db.prepare('SELECT id FROM images WHERE hash = ?').get(hash);
  const duplicate = existing ? 1 : 0;
  if (duplicate) {
    db.prepare('UPDATE images SET duplicate = 1 WHERE hash = ?').run(hash);
  }
  const fileType = ext.replace('.', '');
  const fileSize = buf.length;
  const filename = path.basename(absPath);
  const filePath = `/uploads/${filename}`;
  const info = db.prepare(`
    INSERT INTO images (filename, source_url, file_path, file_type, file_size, hash, perceptual_hash, duplicate)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(filename, sourceUrl, filePath, fileType, fileSize, hash, phash, duplicate);
  return { id: info.lastInsertRowid, duplicate };
}

async function ingestBuffer(buffer, originalName, sourceUrl = null) {
  const ext = path.extname(originalName).toLowerCase();
  if (!ACCEPTED.includes(ext)) throw new Error('Unsupported: ' + originalName);
  const base = path.basename(originalName, ext).replace(/[^a-z0-9_-]/gi, '_');
  const filename = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${base}${ext}`;
  const absPath = path.join(UPLOAD_DIR, filename);
  fs.writeFileSync(absPath, buffer);
  return ingestFile(absPath, filename, sourceUrl);
}

// --- Routes ---

app.post('/api/upload', upload.array('images', 200), async (req, res) => {
  try {
    const results = [];
    for (const f of req.files || []) {
      try {
        const r = await ingestFile(f.path, f.originalname);
        results.push({ ok: true, ...r, filename: f.originalname });
      } catch (e) {
        results.push({ ok: false, filename: f.originalname, error: e.message });
      }
    }
    log('import_files', { count: results.length });
    res.json({ results });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/upload-zip', upload.single('zip'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No zip file' });
    const results = [];
    const dir = await unzipper.Open.file(req.file.path);
    for (const entry of dir.files) {
      if (entry.type !== 'File') continue;
      const ext = path.extname(entry.path).toLowerCase();
      if (!ACCEPTED.includes(ext)) continue;
      const buf = await entry.buffer();
      try {
        const r = await ingestBuffer(buf, path.basename(entry.path));
        results.push({ ok: true, ...r, filename: entry.path });
      } catch (e) {
        results.push({ ok: false, filename: entry.path, error: e.message });
      }
    }
    fs.unlinkSync(req.file.path);
    log('import_zip', { count: results.length });
    res.json({ results });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/import-urls', async (req, res) => {
  try {
    const urls = (req.body.urls || []).map(s => String(s).trim()).filter(Boolean);
    const results = [];
    for (const url of urls) {
      try {
        const resp = await axios.get(url, { responseType: 'arraybuffer', timeout: 15000 });
        const name = path.basename(new URL(url).pathname) || 'image.jpg';
        const r = await ingestBuffer(Buffer.from(resp.data), name, url);
        results.push({ ok: true, url, ...r });
      } catch (e) {
        results.push({ ok: false, url, error: e.message });
      }
    }
    log('import_urls', { count: results.length });
    res.json({ results });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/import-csv', uploadAny.single('csv'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No csv' });
    const records = csvParse(req.file.buffer.toString('utf8'), { columns: true, skip_empty_lines: true });
    const urls = records.map(r => r.image_url || r.url || Object.values(r)[0]).filter(Boolean);
    const results = [];
    for (const url of urls) {
      try {
        const resp = await axios.get(url, { responseType: 'arraybuffer', timeout: 15000 });
        const name = path.basename(new URL(url).pathname) || 'image.jpg';
        const r = await ingestBuffer(Buffer.from(resp.data), name, url);
        results.push({ ok: true, url, ...r });
      } catch (e) {
        results.push({ ok: false, url, error: e.message });
      }
    }
    log('import_csv', { count: results.length });
    res.json({ results });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/import-html', uploadAny.single('html'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No html' });
    const $ = cheerio.load(req.file.buffer.toString('utf8'));
    const urls = [];
    $('img').each((_, el) => {
      const src = $(el).attr('src');
      if (src && /^https?:\/\//i.test(src)) urls.push(src);
    });
    const results = [];
    for (const url of urls) {
      try {
        const resp = await axios.get(url, { responseType: 'arraybuffer', timeout: 15000 });
        const name = path.basename(new URL(url).pathname) || 'image.jpg';
        const r = await ingestBuffer(Buffer.from(resp.data), name, url);
        results.push({ ok: true, url, ...r });
      } catch (e) {
        results.push({ ok: false, url, error: e.message });
      }
    }
    log('import_html', { count: results.length });
    res.json({ results });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/images', (req, res) => {
  const { status, duplicate, q } = req.query;
  const where = [];
  const params = [];
  if (status) { where.push('status = ?'); params.push(status); }
  if (duplicate === '1') { where.push('duplicate = 1'); }
  if (q) { where.push('(filename LIKE ? OR tags LIKE ? OR notes LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const sql = `SELECT * FROM images ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC`;
  res.json(db.prepare(sql).all(...params));
});

app.get('/api/images/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM images WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(row);
});

app.put('/api/images/:id', (req, res) => {
  const { status, notes, tags } = req.body;
  const cur = db.prepare('SELECT * FROM images WHERE id = ?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Not found' });
  const next = {
    status: status ?? cur.status,
    notes: notes ?? cur.notes,
    tags: tags ?? cur.tags,
  };
  db.prepare(`UPDATE images SET status=?, notes=?, tags=?, updated_at=datetime('now') WHERE id=?`)
    .run(next.status, next.notes, next.tags, req.params.id);
  if (status && status !== cur.status) log('status_change', { id: req.params.id, from: cur.status, to: status });
  if (notes !== undefined && notes !== cur.notes) log('notes_update', { id: req.params.id });
  if (tags !== undefined && tags !== cur.tags) log('tags_update', { id: req.params.id });
  res.json(db.prepare('SELECT * FROM images WHERE id = ?').get(req.params.id));
});

app.post('/api/batch', (req, res) => {
  const { ids, status } = req.body;
  if (!Array.isArray(ids) || !status) return res.status(400).json({ error: 'ids[] and status required' });
  const stmt = db.prepare(`UPDATE images SET status=?, updated_at=datetime('now') WHERE id=?`);
  const tx = db.transaction(() => { for (const id of ids) stmt.run(status, id); });
  tx();
  log('batch_status', { count: ids.length, status });
  res.json({ updated: ids.length });
});

app.get('/api/export/json', (req, res) => {
  const rows = db.prepare('SELECT * FROM images ORDER BY id').all();
  log('export', { format: 'json', count: rows.length });
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="dataset.json"');
  res.send(JSON.stringify(rows, null, 2));
});

app.get('/api/export/csv', (req, res) => {
  const rows = db.prepare('SELECT * FROM images ORDER BY id').all();
  const cols = ['id','filename','source_url','file_path','file_type','file_size','hash','perceptual_hash','duplicate','status','tags','notes','created_at','updated_at'];
  const esc = v => {
    if (v === null || v === undefined) return '';
    const s = String(v).replace(/"/g, '""');
    return /[",\n]/.test(s) ? `"${s}"` : s;
  };
  const csv = [cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\n');
  log('export', { format: 'csv', count: rows.length });
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="dataset.csv"');
  res.send(csv);
});

app.get('/api/export/zip', (req, res) => {
  const rows = db.prepare(`SELECT * FROM images WHERE status='keep'`).all();
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="clean_dataset.zip"');
  const zip = archiver('zip', { zlib: { level: 9 } });
  zip.pipe(res);
  for (const r of rows) {
    const abs = path.join(UPLOAD_DIR, path.basename(r.file_path));
    if (fs.existsSync(abs)) zip.file(abs, { name: r.filename });
  }
  zip.append(JSON.stringify(rows, null, 2), { name: 'metadata.json' });
  log('export', { format: 'zip', count: rows.length });
  zip.finalize();
});

app.get('/api/logs', (_req, res) => {
  res.json(db.prepare('SELECT * FROM logs ORDER BY id DESC LIMIT 500').all());
});

app.get('/api/stats', (_req, res) => {
  const total = db.prepare('SELECT COUNT(*) c FROM images').get().c;
  const keep = db.prepare(`SELECT COUNT(*) c FROM images WHERE status='keep'`).get().c;
  const reject = db.prepare(`SELECT COUNT(*) c FROM images WHERE status='reject'`).get().c;
  const review = db.prepare(`SELECT COUNT(*) c FROM images WHERE status='needs_review'`).get().c;
  const duplicates = db.prepare(`SELECT COUNT(*) c FROM images WHERE duplicate=1`).get().c;
  res.json({ total, keep, reject, needs_review: review, duplicates });
});

app.listen(PORT, () => console.log(`[server] http://localhost:${PORT}`));
