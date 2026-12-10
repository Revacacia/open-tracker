import { list } from '@vercel/blob';

// GET /api/opens -> JSON summary of recorded opens, grouped per recipient code.
// Reads the per-hit JSON blobs written by /api/open. If no Blob store is
// connected yet, says so plainly (opens are then only in function logs).
export default async function handler(req, res) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    res.status(200).json({
      configured: false,
      message:
        'Blob store not connected yet. Opens are only in the Vercel function logs (search for OPEN). Connect a Blob store to this project and redeploy.',
      total: 0,
      byCode: {},
      recent: [],
    });
    return;
  }

  try {
    const { blobs } = await list({ prefix: 'opens/' });
    const records = [];
    for (const b of blobs.slice(0, 500)) {
      try {
        const r = await (await fetch(b.url)).json();
        records.push(r);
      } catch {
        // Fall back to what the pathname tells us (code + timestamp).
        const m = /^opens\/([A-Za-z0-9._-]+)-(\d+)-/.exec(b.pathname || '');
        if (m) {
          records.push({
            c: m[1],
            ts: new Date(Number(m[2])).toISOString(),
            ua: null,
          });
        }
      }
    }
    records.sort((a, b) => (a.ts < b.ts ? 1 : -1));
    const byCode = {};
    for (const r of records) {
      byCode[r.c] = byCode[r.c] || { count: 0, last: null };
      byCode[r.c].count += 1;
      if (!byCode[r.c].last || r.ts > byCode[r.c].last) byCode[r.c].last = r.ts;
    }
    res.status(200).json({
      configured: true,
      total: records.length,
      byCode,
      recent: records.slice(0, 100),
    });
  } catch (err) {
    res.status(500).json({
      configured: true,
      error: err && err.message ? err.message : String(err),
      total: 0,
      byCode: {},
      recent: [],
    });
  }
}
