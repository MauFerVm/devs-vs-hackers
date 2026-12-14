/**
 * Precarga levels.json, entities.json y todos los sprites declarados en `frames`.
 * Mantiene una cache en memoria por URL para no recargar imagenes en cada spawn
 * y reporta porcentaje (0 a 100) mediante `onProgress(percent)`.
 */

const spriteCache = new Map();

function loadImage(src) {
  const cached = spriteCache.get(src);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve({ src, img: cached, ok: true });
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth > 0) {
        spriteCache.set(src, img);
        resolve({ src, img, ok: true });
      } else {
        resolve({ src, img: null, ok: false });
      }
    };
    img.onerror = () => {
      console.warn(`[assets] No se pudo cargar el sprite: ${src}. Se usara fallback.`);
      resolve({ src, img: null, ok: false });
    };
    img.src = src;
  });
}

export async function preloadGameAssets(onProgress = () => {}) {
  onProgress(0);

  const levelsRes = await fetch('/config/levels.json');
  if (!levelsRes.ok) {
    throw new Error(`Error cargando levels.json (${levelsRes.status})`);
  }
  const levels = await levelsRes.json();
  onProgress(25);

  const entitiesRes = await fetch('/config/entities.json');
  if (!entitiesRes.ok) {
    throw new Error(`Error cargando entities.json (${entitiesRes.status})`);
  }
  const entities = await entitiesRes.json();
  onProgress(50);

  // Recolectar rutas únicas de frames declaradas en entities.json
  const uniquePaths = new Set();
  Object.values(entities).forEach((entity) => {
    if (Array.isArray(entity.frames)) {
      entity.frames.forEach((frameSrc) => {
        if (typeof frameSrc === 'string' && frameSrc.trim().length > 0) {
          uniquePaths.add(frameSrc.trim());
        }
      });
    }
  });

  const paths = Array.from(uniquePaths);
  const sprites = {};

  if (paths.length === 0) {
    onProgress(100);
    return { levels, entities, sprites };
  }

  let loadedCount = 0;
  await Promise.all(
    paths.map(async (src) => {
      const result = await loadImage(src);
      if (result.ok && result.img) {
        sprites[src] = result.img;
      }
      loadedCount += 1;
      const spriteProgress = Math.round((loadedCount / paths.length) * 50);
      onProgress(Math.min(100, 50 + spriteProgress));
    })
  );

  onProgress(100);
  return { levels, entities, sprites };
}
