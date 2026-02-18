import sharp from 'sharp';

// Get your free API key at https://api.imgbb.com/
const IMGBB_API_KEY = '6ec4be94a0c30a4d2b6bb9a816c8dd9f';

// Максимальный размер картинки для быстрой загрузки
const MAX_SIZE = 1200; // px
const QUALITY = 90; // JPEG quality

// Текст внизу картинки
const WATERMARK_TEXT = 'Uncharted';

async function addWatermark(imageBuffer) {
  const metadata = await sharp(imageBuffer).metadata();
  const width = metadata.width || 1000;
  const height = metadata.height || 1000;
  
  // Размер текста зависит от размера картинки
  const fontSize = Math.round(width * 0.05); // 5% от ширины
  const padding = Math.round(fontSize * 1.2);
  
  // SVG с красивым логотипом Uncharted
  const svgText = `
    <svg width="${width}" height="${height}">
      <defs>
        <linearGradient id="logoGradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style="stop-color:rgba(255,255,255,0.7)"/>
          <stop offset="100%" style="stop-color:rgba(200,200,200,0.5)"/>
        </linearGradient>
        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="1" dy="1" stdDeviation="2" flood-color="rgba(0,0,0,0.3)"/>
        </filter>
      </defs>
      <style>
        .watermark {
          font-family: 'Georgia', 'Times New Roman', serif;
          font-size: ${fontSize}px;
          font-weight: 400;
          font-style: italic;
          fill: url(#logoGradient);
          letter-spacing: 2px;
          filter: url(#shadow);
        }
      </style>
      <text 
        x="${width - padding}" 
        y="${height - padding}" 
        text-anchor="end" 
        class="watermark"
      >${WATERMARK_TEXT}</text>
    </svg>
  `;
  
  return sharp(imageBuffer)
    .composite([{
      input: Buffer.from(svgText),
      top: 0,
      left: 0
    }])
    .toBuffer();
}

async function processImage(base64Image) {
  try {
    // Убираем data:image/...;base64, префикс
    const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    
    // Сжимаем с sharp
    let processed = await sharp(buffer)
      .resize(MAX_SIZE, MAX_SIZE, { 
        fit: 'inside', 
        withoutEnlargement: true 
      })
      .toBuffer();
    
    // Добавляем водяной знак
    processed = await addWatermark(processed);
    
    // Конвертируем в JPEG
    const final = await sharp(processed)
      .jpeg({ quality: QUALITY })
      .toBuffer();
    
    return final.toString('base64');
  } catch (err) {
    console.error('Image processing error:', err);
    // Если ошибка - возвращаем оригинал
    return base64Image.replace(/^data:image\/\w+;base64,/, '');
  }
}

export async function uploadToImgBB(base64Image) {
  if (!IMGBB_API_KEY) {
    console.warn('ImgBB API key not set, skipping upload');
    return null;
  }

  try {
    // Обрабатываем картинку (сжатие + водяной знак)
    const processedBase64 = await processImage(base64Image);

    const formData = new FormData();
    formData.append('key', IMGBB_API_KEY);
    formData.append('image', processedBase64);

    const response = await fetch('https://api.imgbb.com/1/upload', {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      throw new Error('ImgBB upload failed');
    }

    const data = await response.json();
    
    if (data.success && data.data) {
      // Используем display_url - оптимизированная версия для быстрой загрузки
      return data.data.display_url || data.data.url;
    }

    return null;
  } catch (err) {
    console.error('ImgBB upload error:', err);
    return null;
  }
}
