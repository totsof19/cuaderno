// /_blob/<path> -> the uploaded file in Supabase Storage (the app links files this way).
export default function handler(req, res) {
  const raw = Array.isArray(req.query.path) ? req.query.path.join('/') : String(req.query.path || '');
  if (!/^[\w-]+\/[\w.-]+$/.test(raw)) return res.status(404).send('Not found');
  const base = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.redirect(302, `${base}/storage/v1/object/public/assets/${raw}`);
}
