import fs from 'fs';

const OPENROUTER_API_KEY = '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';

const STYLE_PROMPTS = {
  ai_lab: `Generate a new image based on the attached photo.
Keep the EXACT same face, features, age, and appearance of the person.
DO NOT add glasses if the person is not wearing them.
Scene: Futuristic AI laboratory with blurred servers and monitors, soft cold lighting.
Outfit: Stylish tech jacket with subtle glowing seams.
Add minimal holographic HUD elements around the face.
Style: Semi-realistic, cinematic, premium quality.
Square 1:1 format, centered portrait, no text or watermarks.`,

  ai_hologram: `Generate a new image based on the attached photo.
Keep the EXACT same face, features, age, and appearance of the person.
DO NOT add glasses if the person is not wearing them.
Scene: Person with subtle hologram edge glow on shoulders and hair.
Add a thin holographic ring interface around the head like AR halo.
Background: Dark clean gradient, futuristic minimalist corridor.
Outfit: Futuristic dark blue tech suit.
Style: Semi-realistic, cinematic, premium quality.
Square 1:1 format, centered portrait, no text or watermarks.`,

  neural_network: `Generate a new image based on the attached photo.
Keep the EXACT same face, features, age, and appearance of the person.
DO NOT add glasses if the person is not wearing them.
Scene: Glowing neural network (nodes and connections) as soft bokeh behind the person.
Add very subtle node/line projection on the face.
Outfit: Smart IT professional look.
Style: Semi-realistic, cinematic, premium quality.
Square 1:1 format, centered portrait, no text or watermarks.`,

  data_stream: `Generate a new image based on the attached photo.
Keep the EXACT same face, features, age, and appearance of the person.
DO NOT add glasses if the person is not wearing them.
Scene: Data streams (light trails) and particles flowing around the person.
Soft highlighting on cheekbones and face contours.
Background: Futuristic blurred city with subtle neon accents.
Outfit: Modern premium tech jacket.
Style: Semi-realistic, cinematic, premium quality.
Square 1:1 format, centered portrait, no text or watermarks.`,

  ai_stage: `Generate a new image based on the attached photo.
Keep the EXACT same face, features, age, and appearance of the person.
DO NOT add glasses if the person is not wearing them.
Scene: AI conference stage with soft spotlights.
Background screen with abstract AI visualization (no readable text).
Add subtle glow around face contour and light HUD elements on the side.
Outfit: Modern professional suit or tech wear.
Style: Semi-realistic, cinematic, premium quality.
Square 1:1 format, centered portrait, no text or watermarks.`,

  cyberpunk_lab: `Generate a new image based on the attached photo.
Keep the EXACT same face, features, age, and appearance of the person.
DO NOT add glasses if the person is not wearing them.
Scene: Cyberpunk computer science lab with neon lights and holographic screens.
Person holding a futuristic glowing tablet with 3D holographic code.
Background: Dark lab with floating code snippets, cyan and magenta neon accents.
Add glowing circuit patterns and subtle holographic UI elements.
Style: Semi-realistic, cinematic, high-tech atmosphere.
Square 1:1 format, centered portrait, no text or watermarks.`
};

function getRandomStyle() {
  const styles = Object.keys(STYLE_PROMPTS);
  const randomStyle = styles[Math.floor(Math.random() * styles.length)];
  console.log(`🎲 Выбран случайный стиль: ${randomStyle}`);
  return randomStyle;
}

export async function generateWithAI(imageBase64, style = 'random') {
  const selectedStyle = (!style || style === 'random') ? getRandomStyle() : style;
  const prompt = STYLE_PROMPTS[selectedStyle] || STYLE_PROMPTS[getRandomStyle()];

  console.log('📝 Выбран стиль:', selectedStyle);
  console.log('📝 Отправляю промпт:', prompt.substring(0, 100) + '...');
  
  // Store selected style for return
  const actualStyle = selectedStyle;

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'http://localhost:3000',
      'X-Title': 'Unchart Photo Booth'
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash-image',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: imageBase64 } }
          ]
        }
      ],
      max_tokens: 8192
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    console.error('❌ API Error:', err);
    throw new Error(err.error?.message || 'AI generation failed');
  }

  const data = await response.json();
  fs.writeFileSync('last_response.json', JSON.stringify(data, null, 2));
  console.log('📦 Получен ответ, ищу картинку...');

  const message = data.choices?.[0]?.message || {};
  const content = message?.content;

  // Helper to return result with style info
  const result = (image) => ({ image, style: actualStyle, prompt });

  // Check array content
  if (Array.isArray(content)) {
    for (const part of content) {
      if (part.image?.image_data?.data) {
        console.log('✅ Найдена картинка в image.image_data.data');
        return result(`data:image/png;base64,${part.image.image_data.data}`);
      }
      if (part.inline_data?.data) {
        console.log('✅ Найдена картинка в inline_data.data');
        return result(`data:${part.inline_data.mime_type || 'image/png'};base64,${part.inline_data.data}`);
      }
      if (part.type === 'image_url' && part.image_url?.url) {
        console.log('✅ Найдена картинка в image_url.url');
        return result(part.image_url.url);
      }
      if (part.image_url?.url) {
        console.log('✅ Найдена картинка в image_url.url (alt)');
        return result(part.image_url.url);
      }
      if (part.type === 'image') {
        if (part.url) {
          console.log('✅ Найдена картинка в part.url');
          return result(part.url);
        }
        if (part.data) {
          console.log('✅ Найдена картинка в part.data');
          return result(`data:image/png;base64,${part.data}`);
        }
        if (part.source?.data) {
          console.log('✅ Найдена картинка в part.source.data');
          return result(`data:${part.source.media_type || 'image/png'};base64,${part.source.data}`);
        }
      }
      if (part.b64_json) {
        console.log('✅ Найдена картинка в b64_json');
        return result(`data:image/png;base64,${part.b64_json}`);
      }
    }
  }

  // Check images array
  if (Array.isArray(message.images) && message.images.length > 0) {
    const img = message.images[0];
    if (img.image_url?.url) {
      console.log('✅ Найдена картинка в message.images');
      return result(img.image_url.url);
    }
  }

  // Check string content for base64
  if (typeof content === 'string') {
    const b64Match = content.match(/data:image\/[^;]+;base64,[A-Za-z0-9+/=]+/);
    if (b64Match) {
      console.log('✅ Найдена картинка в строке (data:image)');
      return result(b64Match[0]);
    }
    if (content.length > 1000 && /^[A-Za-z0-9+/=\s]+$/.test(content)) {
      console.log('✅ Найдена картинка как raw base64');
      return result(`data:image/png;base64,${content.replace(/\s/g, '')}`);
    }
  }

  console.log('❌ Картинка не найдена в ответе');
  console.log('📋 Content type:', typeof content);
  console.log('📋 Content:', JSON.stringify(content).substring(0, 500));
  
  return { image: null, style: actualStyle, prompt };
}
