import pool, { initDatabase } from '../../../lib/db.js';

export default async function handler(req, res) {
  await initDatabase();

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const [rows] = await pool.query('SELECT * FROM photos ORDER BY created_at DESC LIMIT 1');
    res.json(rows[0] || null);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
