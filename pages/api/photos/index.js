import pool, { initDatabase } from '../../../lib/db.js';

export default async function handler(req, res) {
  await initDatabase();

  if (req.method === 'GET') {
    try {
      const { includeDisplayed } = req.query;
      
      // Only select necessary fields - NOT the heavy base64 images
      if (includeDisplayed === 'true') {
        // Return ALL photos with public_url (for page reload persistence)
        const [rows] = await pool.query(
          'SELECT id, public_url, status, created_at, displayed, style, style_icon FROM photos WHERE public_url IS NOT NULL ORDER BY created_at ASC'
        );
        res.json(rows);
      } else {
        // Only return photos that haven't been displayed yet (new photos)
        const [rows] = await pool.query(
          'SELECT id, public_url, status, created_at, displayed, style, style_icon FROM photos WHERE public_url IS NOT NULL AND (displayed = 0 OR displayed IS NULL) ORDER BY created_at ASC LIMIT 24'
        );
        res.json(rows);
      }
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
    return;
  }

  // Mark photo as displayed
  if (req.method === 'PATCH') {
    try {
      const { id } = req.body;
      if (!id) {
        res.status(400).json({ error: 'ID required' });
        return;
      }
      await pool.query('UPDATE photos SET displayed = 1 WHERE id = ?', [id]);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
    return;
  }

  if (req.method === 'DELETE') {
    try {
      await pool.query('DELETE FROM photos');
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
