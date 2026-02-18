import mysql from 'mysql2/promise';

const baseConfig = {
  host: 'localhost',
  user: 'root',
  password: '',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

let pool = globalThis.__unchartPool;
if (!pool) {
  pool = mysql.createPool({ ...baseConfig, database: 'unchart_photobooth' });
  globalThis.__unchartPool = pool;
}

let initPromise = globalThis.__unchartDbInit;
if (!initPromise) {
  initPromise = (async () => {
    const conn = await mysql.createConnection(baseConfig);
    await conn.query('CREATE DATABASE IF NOT EXISTS unchart_photobooth');
    await conn.end();

    await pool.query(`
      CREATE TABLE IF NOT EXISTS photos (
        id INT AUTO_INCREMENT PRIMARY KEY,
        original_image LONGTEXT NOT NULL,
        generated_image LONGTEXT,
        public_url VARCHAR(512),
        analysis TEXT,
        style VARCHAR(255),
        style_icon VARCHAR(255),
        status VARCHAR(50) DEFAULT 'processing',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // Add public_url column if it doesn't exist (for existing tables)
    try {
      await pool.query(`ALTER TABLE photos ADD COLUMN public_url VARCHAR(512)`);
    } catch (e) {
      // Column already exists, ignore
    }
    
    // Add displayed column to track shown photos
    try {
      await pool.query(`ALTER TABLE photos ADD COLUMN displayed TINYINT DEFAULT 0`);
    } catch (e) {
      // Column already exists, ignore
    }
  })();
  globalThis.__unchartDbInit = initPromise;
}

export async function initDatabase() {
  return initPromise;
}

export default pool;
