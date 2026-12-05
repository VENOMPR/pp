import type { RequestHandler } from 'express';

export function widgetCors(origins = ''): RequestHandler {
  const allowed = new Set<string>();
  for (const entry of origins.split(',').map(value => value.trim()).filter(Boolean)) {
    const url = new URL(entry);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password ||
        url.pathname !== '/' || url.search || url.hash) {
      throw new Error('WIDGET_ALLOWED_ORIGINS must contain comma-separated HTTP(S) origins.');
    }
    allowed.add(url.origin);
  }

  return (req, res, next) => {
    res.vary('Origin');
    res.set('Cache-Control', 'no-store');
    const origin = req.get('Origin');
    if (!origin || origin === `${req.protocol}://${req.get('host')}`) {
      next();
      return;
    }
    if (allowed.size && !allowed.has(origin)) {
      res.status(403).json({ error: 'This origin is not allowed to use the widget.' });
      return;
    }

    res.set('Access-Control-Allow-Origin', allowed.size ? origin : '*');
    if (req.method === 'OPTIONS') {
      res.set('Access-Control-Allow-Methods', 'GET, POST');
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Requested-With');
      res.set('Access-Control-Max-Age', '600');
      res.sendStatus(204);
      return;
    }
    next();
  };
}
