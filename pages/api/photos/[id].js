import pool, { initDatabase } from '../../../lib/db.js';

export default async function handler(req, res) {
  await initDatabase();

  const { id } = req.query;

  if (!id || isNaN(Number(id))) {
    res.status(400).json({ error: 'Invalid ID' });
    return;
  }

  // GET - получить одно фото
  if (req.method === 'GET') {
    try {
      const [rows] = await pool.query(
        'SELECT id, public_url, status, created_at, displayed FROM photos WHERE id = ?',
        [id]
      );
      if (rows.length === 0) {
        res.status(404).json({ error: 'Photo not found' });
        return;
      }
      res.json(rows[0]);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
    return;
  }

  // DELETE - удалить фото по ID
  if (req.method === 'DELETE') {
    try {
      const [result] = await pool.query('DELETE FROM photos WHERE id = ?', [id]);
      if (result.affectedRows === 0) {
        res.status(404).json({ error: 'Photo not found' });
        return;
      }
      res.json({ success: true, deleted: id });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
