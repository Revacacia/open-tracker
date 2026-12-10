import { put } from '@vercel/blob';

// 1x1 transparent GIF (43 bytes)
const GIF = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64'
);

function safeCode(raw) {
  const c = String(raw || 'unknown').slice(0, 80);
  return c.replace(/[^a-zA-Z0-9._-]/g, '_') || 'unknown';
}

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const code = safeCode(url.searchParams.get('c'));
  const record = {
    c: code,
    ts: new Date().toISOString(),
    ua: req.headers['user-agent'] || null,
  };

  // Log the open first (best effort), then serve the pixel no matter what.
  try {
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const key = `opens/${code}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.json`;
      await put(key, JSON.stringify(record), {
        access: 'private',
        contentType: 'application/json',
      });
    } else {
      // No Blob store connected yet: fall back to function logs.
      console.log('OPEN', JSON.stringify(record));
    }
  } catch (err) {
    console.error(
      'OPEN_LOG_FAILED',
      err && err.message ? err.message : err,
      JSON.stringify(record)
    );
  }

  res.setHeader('Content-Type', 'image/gif');
  res.setHeader(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, proxy-revalidate'
  );
  res.setHeader('Content-Length', String(GIF.length));
  res.status(200).end(GIF);
}
