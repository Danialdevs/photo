const https = require('https');
const fs = require('fs');
const next = require('next');

const dev = true;
const hostname = '0.0.0.0';
const port = 3000;

// Инициализация Next.js
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// HTTPS сертификаты (mkcert)
const httpsOptions = {
  key: fs.readFileSync('./172.20.10.4+1-key.pem'),
  cert: fs.readFileSync('./172.20.10.4+1.pem'),
};

// Запуск сервера
app.prepare().then(() => {
  https.createServer(httpsOptions, (req, res) => {
    handle(req, res);
  }).listen(port, hostname, () => {
    console.log(`✅ HTTPS сервер запущен: https://172.20.10.4:${port}`);
  });
}).catch(err => {
  console.error('❌ Ошибка запуска сервера:', err);
});
