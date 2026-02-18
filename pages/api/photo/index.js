import pool, { initDatabase } from '../../../lib/db.js';
import { generateWithAI } from '../../../lib/ai.js';
import { uploadToImgBB } from '../../../lib/imgbb.js';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '50mb'
    }
  }
};

export default async function handler(req, res) {
  await initDatabase();

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const { original_image, style, style_icon } = req.body;

    const [result] = await pool.query(
      `INSERT INTO photos (original_image, generated_image, public_url, analysis, style, style_icon, status)
       VALUES (?, NULL, NULL, 'Generating...', ?, ?, 'processing')`,
      [original_image, style, style_icon]
    );

    const photoId = result.insertId;
    res.json({ id: photoId, success: true });

    void (async () => {
      try {
        const result = await generateWithAI(original_image, style?.toLowerCase());

        if (result.image) {
          // Upload to ImgBB for public URL
          const publicUrl = await uploadToImgBB(result.image);
          
          // Save actual style used (important for random)
          await pool.query(
            `UPDATE photos SET generated_image = ?, public_url = ?, analysis = 'AI Generated!', status = 'complete', style = ? WHERE id = ?`,
            [result.image, publicUrl, result.style, photoId]
          );
        } else {
          await pool.query(
            `UPDATE photos SET analysis = 'Generation complete (no image)', status = 'complete', style = ? WHERE id = ?`,
            [result.style, photoId]
          );
        }
      } catch (genErr) {
        await pool.query(
          `UPDATE photos SET analysis = ?, status = 'error' WHERE id = ?`,
          [genErr.message, photoId]
        );
      }
    })();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
