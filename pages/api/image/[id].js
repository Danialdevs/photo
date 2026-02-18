import { pool, initDb } from '../../../lib/db';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    await initDb();
    const { id } = req.query;

    const [rows] = await pool.query(
      'SELECT generated_image FROM photos WHERE id = ?',
      [id]
    );

    if (!rows.length || !rows[0].generated_image) {
      return res.status(404).json({ error: 'Image not found' });
    }

    const base64 = rows[0].generated_image;
    // Extract actual base64 data (remove data:image/...;base64, prefix)
    const matches = base64.match(/^data:image\/(\w+);base64,(.+)$/);
    
    if (!matches) {
      return res.status(500).json({ error: 'Invalid image format' });
    }

    const type = matches[1];
    const data = matches[2];
    const buffer = Buffer.from(data, 'base64');

    res.setHeader('Content-Type', `image/${type}`);
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);
  } catch (err) {
    console.error('Image fetch error:', err);
    res.status(500).json({ error: 'Failed to fetch image' });
  }
}
