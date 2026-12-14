/**
 * Motor del juego: layout del tablero, game loop con deltaTime, actualización de ítems
 * y render (tablero + ítems con fallback de rectángulos cuando no hay sprites).
 *
 * Convención de carril: `pos` va de 0 (nodo de entrada derecho) a LANE_LENGTH (servidor izquierdo).
 * La proyección visual es x = SPAWN_X - pos.
 */
import {
  createSpawner,
  LANE_COUNT,
  LANE_LENGTH,
} from './spawner.js';

export const BOARD_LAYOUT = {
  WIDTH: 960,
  HEIGHT: 540,
  LANE_COUNT,
  PADDING_Y: 22,
  LANE_HEIGHT: 124,
  SERVER_X: 28,
  SERVER_WIDTH: 92,
  SERVER_HEIGHT: 96,
  SERVER_LINE_X: 132,
  SPAWN_X: 932,
  LANE_START_X: 932,
  LANE_LENGTH,
};

export const ITEM_SIZE = { WIDTH: 68, HEIGHT: 56 };
export const SPRITE_DRAW_SIZE = 64;

const DARK_SPRITE_IDS = new Set(['spyware', 'ransomware', 'ddos_heavy']);

/** Convierte progreso lógico `pos` a coordenada X del canvas (derecha → izquierda). */
export function lanePosToX(pos) {
  return BOARD_LAYOUT.SPAWN_X - pos;
}

export function laneCenterY(lane) {
  const { PADDING_Y, LANE_HEIGHT } = BOARD_LAYOUT;
  return PADDING_Y + lane * LANE_HEIGHT + LANE_HEIGHT / 2;
}

/* ------------------------------------------------------------------ */
/* Render del tablero                                                  */
/* ------------------------------------------------------------------ */

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/** Servidor cyberpunk idéntico en el extremo izquierdo de un carril. */
function drawServerUnit(ctx, x, centerY, width, height, pulsePhase) {
  const y = Math.round(centerY - height / 2);

  // Conector hacia el carril (lateral derecho del servidor)
  ctx.fillStyle = '#0E7490';
  ctx.fillRect(x + width, Math.round(centerY - 10), 12, 20);
  ctx.fillStyle = '#22D3EE';
  ctx.fillRect(x + width, Math.round(centerY - 3), 12, 6);

  // Resplandor base
  ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
  drawRoundedRect(ctx, x - 3, y - 3, width + 6, height + 6, 10);
  ctx.fill();

  // Chasis
  ctx.fillStyle = '#0B132B';
  drawRoundedRect(ctx, x, y, width, height, 8);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#22D3EE';
  ctx.stroke();

  // Cabezal
  ctx.fillStyle = '#132046';
  ctx.fillRect(x + 6, y + 6, width - 12, 12);
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(x + 10, y + 10, 26, 4);

  const ledOn = Math.sin(pulsePhase) > -0.25;
  ctx.fillStyle = ledOn ? '#34D399' : '#065F46';
  ctx.fillRect(x + width - 24, y + 10, 5, 4);
  ctx.fillStyle = '#22D3EE';
  ctx.fillRect(x + width - 15, y + 10, 5, 4);

  // 3 blades idénticos
  for (let b = 0; b < 3; b += 1) {
    const bladeY = y + 24 + b * 22;
    ctx.fillStyle = '#111C3D';
    ctx.fillRect(x + 8, bladeY, width - 16, 17);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 8.5, bladeY + 0.5, width - 17, 16);

    ctx.fillStyle = '#1E293B';
    for (let slot = 0; slot < 4; slot += 1) {
      ctx.fillRect(x + 13 + slot * 9, bladeY + 5, 6, 7);
    }

    ctx.fillStyle = '#34D399';
    ctx.fillRect(x + width - 26, bladeY + 6, 5, 5);
    ctx.fillStyle = b === 1 && !ledOn ? '#0E7490' : '#22D3EE';
    ctx.fillRect(x + width - 18, bladeY + 6, 5, 5);
  }
}

/** Tablero 960x540: 4 carriles, servidores a la izquierda y nodos de entrada a la derecha. */
export function drawBoard(ctx, elapsedSec = 0) {
  const {
    WIDTH,
    HEIGHT,
    LANE_COUNT: laneCount,
    PADDING_Y,
    LANE_HEIGHT,
    SPAWN_X,
    SERVER_LINE_X,
    SERVER_X,
    SERVER_WIDTH,
    SERVER_HEIGHT,
  } = BOARD_LAYOUT;

  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#060919';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.strokeStyle = 'rgba(34, 211, 238, 0.05)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= WIDTH; gx += 32) {
    ctx.beginPath();
    ctx.moveTo(gx + 0.5, 0);
    ctx.lineTo(gx + 0.5, HEIGHT);
    ctx.stroke();
  }
  for (let gy = 0; gy <= HEIGHT; gy += 32) {
    ctx.beginPath();
    ctx.moveTo(0, gy + 0.5);
    ctx.lineTo(WIDTH, gy + 0.5);
    ctx.stroke();
  }

  for (let i = 0; i < laneCount; i += 1) {
    const laneTop = PADDING_Y + i * LANE_HEIGHT;
    const centerY = laneTop + LANE_HEIGHT / 2;
    const trackTop = laneTop + 8;
    const trackHeight = LANE_HEIGHT - 16;

    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(13, 22, 48, 0.82)' : 'rgba(10, 17, 38, 0.82)';
    drawRoundedRect(
      ctx,
      SERVER_X - 10,
      trackTop,
      SPAWN_X - SERVER_X + 20,
      trackHeight,
      10
    );
    ctx.fill();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(SERVER_LINE_X + 8, centerY);
    ctx.lineTo(SPAWN_X - 18, centerY);
    ctx.stroke();
    ctx.restore();

    // Nodo de entrada derecho
    ctx.fillStyle = 'rgba(255, 31, 142, 0.16)';
    drawRoundedRect(ctx, SPAWN_X - 12, centerY - 26, 14, 52, 4);
    ctx.fill();
    ctx.fillStyle = '#FF1F8E';
    ctx.fillRect(SPAWN_X - 7, Math.round(centerY - 14), 4, 28);
  }

  // Línea perimetral punteada delante de los servidores
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SERVER_LINE_X, PADDING_Y + 6);
  ctx.lineTo(SERVER_LINE_X, HEIGHT - PADDING_Y - 6);
  ctx.stroke();
  ctx.restore();

  const pulsePhase = elapsedSec * 3.2;
  for (let i = 0; i < laneCount; i += 1) {
    drawServerUnit(
      ctx,
      SERVER_X,
      laneCenterY(i),
      SERVER_WIDTH,
      SERVER_HEIGHT,
      pulsePhase
    );
  }

  ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, WIDTH - 2, HEIGHT - 2);
}

/* ------------------------------------------------------------------ */
/* Render de ítems (sprites con fallback)                              */
/* ------------------------------------------------------------------ */

function textColorFor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#FFFFFF';
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#050816' : '#FFFFFF';
}

function isImageReady(img) {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

function getSpriteFrame(item, sprites) {
  if (!item.frames || !item.frames.length || !sprites) return null;
  const index = Math.floor(item.age * (item.fps || 4)) % item.frames.length;
  const current = sprites[item.frames[index]];
  if (isImageReady(current)) return current;

  for (const framePath of item.frames) {
    const candidate = sprites[framePath];
    if (isImageReady(candidate)) return candidate;
  }
  return null;
}

function getItemDrawBox(img) {
  if (!img) {
    return { w: ITEM_SIZE.WIDTH, h: ITEM_SIZE.HEIGHT };
  }
  const natW = img.naturalWidth || SPRITE_DRAW_SIZE;
  const natH = img.naturalHeight || SPRITE_DRAW_SIZE;
  const scale = Math.min(SPRITE_DRAW_SIZE / natW, SPRITE_DRAW_SIZE / natH);
  return {
    w: Math.round(natW * scale),
    h: Math.round(natH * scale),
  };
}

function drawItemFallback(ctx, item, x, y) {
  const { WIDTH: w, HEIGHT: h } = ITEM_SIZE;
  const left = Math.round(x - w / 2);
  const top = Math.round(y - h / 2);

  ctx.fillStyle = item.fallbackColor || '#94A3B8';
  drawRoundedRect(ctx, left, top, w, h, 8);
  ctx.fill();

  // Borde: sólido en buenos, punteado en enemigos (distinción no solo por color)
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  if (item.kind === 'bad') ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.restore();

  // Etiqueta centrada, ajustada al ancho disponible
  let fontSize = 13;
  ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
  while (fontSize > 8 && ctx.measureText(item.label).width > w - 8) {
    fontSize -= 1;
    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
  }
  ctx.fillStyle = textColorFor(item.fallbackColor);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(item.label, x, y + 1);
}

export function drawItem(ctx, item, sprites) {
  const x = lanePosToX(item.pos);
  const y = laneCenterY(item.lane);

  const img = getSpriteFrame(item, sprites);
  if (img) {
    const { w, h } = getItemDrawBox(img);
    const left = Math.round(x - w / 2);
    const top = Math.round(y - h / 2);

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (item.fallbackColor) {
      ctx.shadowColor = item.fallbackColor;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.shadowBlur = DARK_SPRITE_IDS.has(item.entityId)
        ? 12
        : item.kind === 'bad'
          ? 8
          : 5;
    }

    ctx.drawImage(img, left, top, w, h);
    ctx.restore();
    return;
  }
  drawItemFallback(ctx, item, x, y);
}

/* ------------------------------------------------------------------ */
/* Game loop                                                           */
/* ------------------------------------------------------------------ */

/**
 * Loop con requestAnimationFrame y deltaTime en segundos (acotado para evitar saltos
 * tras pestañas en segundo plano). Devuelve una función `stop`.
 */
export function startGameLoop(tick, maxDt = 0.1) {
  let last = performance.now();
  let rafId = null;

  const frame = (now) => {
    const dt = Math.min(maxDt, Math.max(0, (now - last) / 1000));
    last = now;
    tick(dt);
    rafId = window.requestAnimationFrame(frame);
  };

  rafId = window.requestAnimationFrame(frame);
  return () => {
    if (rafId !== null) window.cancelAnimationFrame(rafId);
  };
}

/* ------------------------------------------------------------------ */
/* Engine: reglas, interacción y estado de partida                     */
/* ------------------------------------------------------------------ */

const HIT_PADDING = 6; // margen extra de toque (px lógicos) para facilitar el clic en móvil
const ITEM_FLASH_SEC = 0.12;
const SERVER_FX_BAD_SEC = 0.45;
const SERVER_FX_GOOD_SEC = 0.22;
const BURST_SEC = 0.35;

function drawHpBar(ctx, item, x, y, boxHeight) {
  const barW = ITEM_SIZE.WIDTH;
  const barH = 6;
  const left = Math.round(x - barW / 2);
  const top = Math.round(y - boxHeight / 2 - barH - 5);
  const ratio = Math.max(0, item.hp / item.maxHp);

  ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
  ctx.fillRect(left - 1, top - 1, barW + 2, barH + 2);
  ctx.fillStyle = ratio > 0.5 ? '#34D399' : ratio > 0.25 ? '#FACC15' : '#F43F5E';
  ctx.fillRect(left, top, Math.round(barW * ratio), barH);

  // Separadores por cada punto de vida
  ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
  for (let i = 1; i < item.maxHp; i += 1) {
    ctx.fillRect(left + Math.round((barW * i) / item.maxHp) - 1, top, 2, barH);
  }
}

function drawItemOverlays(ctx, item, elapsed = 0, sprites = null) {
  const x = lanePosToX(item.pos);
  const y = laneCenterY(item.lane);
  const img = getSpriteFrame(item, sprites);
  const { w, h } = getItemDrawBox(img);

  if (item.flash > 0) {
    const intensity = Math.min(1, item.flash / ITEM_FLASH_SEC);
    ctx.save();
    if (img) {
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = intensity * 0.85;
      ctx.shadowColor = '#FFFFFF';
      ctx.shadowBlur = 12;
      ctx.drawImage(img, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
    } else {
      ctx.globalAlpha = intensity * 0.75;
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, Math.round(x - w / 2), Math.round(y - h / 2), w, h, 8);
      ctx.fill();
    }
    ctx.restore();
  }

  // Anillo pulsante para resaltar el objetivo en el tutorial
  if (item.highlight) {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 6);
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.45 * pulse;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FACC15';
    drawRoundedRect(
      ctx,
      Math.round(x - w / 2) - 5 - pulse * 3,
      Math.round(y - h / 2) - 5 - pulse * 3,
      w + 10 + pulse * 6,
      h + 10 + pulse * 6,
      12
    );
    ctx.stroke();
    ctx.restore();
  }

  if (item.maxHp > 1) drawHpBar(ctx, item, x, y, h);
}

function drawServerFx(ctx, fx, lane) {
  if (!fx || fx.ttl <= 0) return;
  const { SERVER_X, SERVER_WIDTH, SERVER_HEIGHT } = BOARD_LAYOUT;
  const alpha = Math.min(1, fx.ttl / fx.maxTtl);
  const y = laneCenterY(lane) - SERVER_HEIGHT / 2;

  ctx.save();
  ctx.globalAlpha = alpha * 0.5;
  ctx.fillStyle = fx.color;
  drawRoundedRect(ctx, SERVER_X - 4, y - 4, SERVER_WIDTH + 20, SERVER_HEIGHT + 8, 10);
  ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 3;
  ctx.strokeStyle = fx.color;
  ctx.stroke();
  ctx.restore();
}

function drawBurst(ctx, fx) {
  const progress = 1 - fx.ttl / fx.maxTtl;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - progress);
  ctx.strokeStyle = fx.color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(fx.x, fx.y, 10 + progress * 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * @param {object} options
 * @param {object} options.levelConfig entrada de levels.json
 * @param {object} options.entities entities.json
 * @param {object} [options.sprites] mapa ruta → HTMLImageElement
 * @param {(snapshot:object)=>void} [options.onChange] se llama cuando cambian
 *   vidas, puntaje, goodReceived o estado de la partida
 */
export function createGameEngine({
  levelConfig,
  entities,
  sprites,
  rng = Math.random,
  onChange = () => {},
  scripted = false, // modo tutorial: sin spawns automáticos ni penalizaciones
  onEvent = () => {}, // { type: 'arrived' | 'enemyHit' | 'enemyDestroyed' | 'goodClicked', item }
}) {
  const level = levelConfig || {};
  const maxLives = level.lives ?? 5;
  const goalGoodItems = level.goalGoodItems ?? 10;
  const serverHitPenalty = level.serverHitPenalty ?? 10;

  const spawner = createSpawner({ levelConfig, entities, rng });

  const state = {
    items: [],
    elapsed: 0,
    lives: maxLives,
    score: 0,
    goodReceived: 0,
    status: 'playing', // 'playing' | 'victory' | 'defeat'
    serverFx: Array.from({ length: BOARD_LAYOUT.LANE_COUNT }, () => null),
    bursts: [],
  };

  let lastSnapshot = null;

  function getSnapshot() {
    return {
      lives: state.lives,
      score: state.score,
      goodReceived: state.goodReceived,
      status: state.status,
    };
  }

  function notify(force = false) {
    const snap = getSnapshot();
    if (
      !force &&
      lastSnapshot &&
      lastSnapshot.lives === snap.lives &&
      lastSnapshot.score === snap.score &&
      lastSnapshot.goodReceived === snap.goodReceived &&
      lastSnapshot.status === snap.status
    ) {
      return;
    }
    lastSnapshot = snap;
    onChange(snap);
  }

  function checkEnd() {
    if (state.status !== 'playing') return;
    if (state.goodReceived >= goalGoodItems) state.status = 'victory';
    else if (state.lives <= 0) state.status = 'defeat';
  }

  function addBurst(item, color) {
    state.bursts.push({
      x: lanePosToX(item.pos),
      y: laneCenterY(item.lane),
      color,
      ttl: BURST_SEC,
      maxTtl: BURST_SEC,
    });
  }

  function setServerFx(lane, color, sec) {
    state.serverFx[lane] = { color, ttl: sec, maxTtl: sec };
  }

  /** Ítem que llegó al servidor. */
  function resolveArrival(item) {
    if (scripted) {
      setServerFx(
        item.lane,
        item.kind === 'good' ? '#34D399' : '#F43F5E',
        item.kind === 'good' ? SERVER_FX_GOOD_SEC : SERVER_FX_BAD_SEC
      );
      onEvent({ type: 'arrived', item });
      return;
    }
    if (item.kind === 'good') {
      state.goodReceived += 1;
      state.score += item.pointsOnDeliver;
      setServerFx(item.lane, '#34D399', SERVER_FX_GOOD_SEC);
      onEvent({ type: 'goodSaved', item });
    } else {
      state.lives = Math.max(0, state.lives - 1);
      state.score = Math.max(0, state.score - serverHitPenalty);
      setServerFx(item.lane, '#F43F5E', SERVER_FX_BAD_SEC);
      onEvent({ type: 'serverHit', item });
    }
    checkEnd();
  }

  function update(dt) {
    if (state.status !== 'playing') return;
    state.elapsed += dt;

    // Decaimiento de efectos visuales
    for (let i = 0; i < state.serverFx.length; i += 1) {
      const fx = state.serverFx[i];
      if (fx) {
        fx.ttl -= dt;
        if (fx.ttl <= 0) state.serverFx[i] = null;
      }
    }
    state.bursts = state.bursts.filter((b) => {
      b.ttl -= dt;
      return b.ttl > 0;
    });

    // Movimiento independiente de FPS: pos += speedPx * dt
    for (const item of state.items) {
      item.pos += item.speedPx * dt;
      item.age += dt;
      if (item.flash > 0) item.flash = Math.max(0, item.flash - dt);
    }

    // Colisión con servidores: los ítems que llegan a laneLength salen del carril
    const arrived = [];
    state.items = state.items.filter((item) => {
      if (item.pos >= LANE_LENGTH) {
        arrived.push(item);
        return false;
      }
      return true;
    });
    for (const item of arrived) {
      resolveArrival(item);
      if (state.status !== 'playing') break;
    }

    if (!scripted && state.status === 'playing') {
      const spawned = spawner.update(dt * 1000, state.items);
      if (spawned) state.items.push(spawned);
    }

    notify();
  }

  /** Ítem más cercano al punto (x, y) lógico, filtrando por tipo. */
  function hitTest(x, y, kind) {
    const halfW = Math.max(ITEM_SIZE.WIDTH, SPRITE_DRAW_SIZE) / 2 + HIT_PADDING;
    const halfH = Math.max(ITEM_SIZE.HEIGHT, SPRITE_DRAW_SIZE) / 2 + HIT_PADDING;
    let best = null;
    let bestDist = Infinity;

    for (const item of state.items) {
      if (item.kind !== kind) continue;
      const dx = x - lanePosToX(item.pos);
      const dy = y - laneCenterY(item.lane);
      if (Math.abs(dx) > halfW || Math.abs(dy) > halfH) continue;
      const dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        best = item;
        bestDist = dist;
      }
    }
    return best;
  }

  function removeItem(item) {
    state.items = state.items.filter((it) => it !== item);
  }

  /**
   * Clic/toque en coordenadas lógicas del tablero (960x540).
   * Prioriza enemigos sobre ítems buenos y golpea un solo objeto por clic.
   */
  function handlePointer(x, y) {
    if (state.status !== 'playing') return;

    const enemy = hitTest(x, y, 'bad');
    if (enemy) {
      enemy.hp -= 1;
      state.score += enemy.pointsPerClick;
      if (enemy.hp <= 0) {
        removeItem(enemy);
        onEvent({ type: 'enemyDestroyed', item: enemy });
        addBurst(enemy, enemy.fallbackColor || '#FFFFFF');
      } else {
        enemy.flash = ITEM_FLASH_SEC;
        onEvent({ type: 'enemyHit', item: enemy });
      }
      notify();
      return;
    }

    const good = hitTest(x, y, 'good');
    if (good) {
      removeItem(good);
      onEvent({ type: 'goodClicked', item: good });
      addBurst(good, '#F43F5E');
      state.goodReceived = Math.max(0, state.goodReceived - 1);
      notify();
    }
  }

  function render(ctx) {
    drawBoard(ctx, state.elapsed);
    state.serverFx.forEach((fx, lane) => drawServerFx(ctx, fx, lane));

    for (const item of state.items) {
      drawItem(ctx, item, sprites);
      drawItemOverlays(ctx, item, state.elapsed, sprites);
    }
    for (const burst of state.bursts) drawBurst(ctx, burst);
  }

  function reset() {
    state.items = [];
    state.elapsed = 0;
    state.lives = maxLives;
    state.score = 0;
    state.goodReceived = 0;
    state.status = 'playing';
    state.serverFx = state.serverFx.map(() => null);
    state.bursts = [];
    spawner.reset();
    notify(true);
  }

  /** Modo guionado: lanza un ítem concreto en un carril concreto (pos = 0). */
  function spawnScripted(entityId, lane, { highlight = true } = {}) {
    const item = spawner.createItem(entityId, lane);
    if (!item) return null;
    item.highlight = highlight;
    state.items.push(item);
    return item;
  }

  return {
    state,
    update,
    render,
    reset,
    handlePointer,
    getSnapshot,
    spawnScripted,
  };
}
