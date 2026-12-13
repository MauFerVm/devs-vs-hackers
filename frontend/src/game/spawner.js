/**
 * Spawner: decide cuándo, qué y en qué carril lanzar ítems.
 *
 * Coordenadas de carril: `pos` crece de 0 (nodo de entrada derecho) a `laneLength`
 * (servidor izquierdo). El dibujo de derecha a izquierda lo resuelve el engine.
 */

export const BASE_SPEED = 80; // px lógicos por segundo (tablero 960x540)
export const MIN_GAP = 72; // separación mínima entre ítems de un mismo carril (px)
export const LANE_COUNT = 4;
export const LANE_LENGTH = 800;

const INITIAL_DELAY_MS = 600;
const RETRY_DELAY_MS = 150;

/**
 * Anti-superposición: valida si un ítem nuevo (nace en pos = 0) puede entrar al carril.
 * @param {Array<{pos:number, speedPx:number}>} laneItems ítems activos del carril
 */
export function canSpawnInLane(
  laneItems,
  newSpeed,
  laneLength = LANE_LENGTH,
  minGap = MIN_GAP
) {
  for (const item of laneItems) {
    // 1. Espacio libre en la entrada
    if (item.pos < minGap) return false;

    // 2. Si el nuevo es más rápido, no debe alcanzar al de adelante antes del servidor
    if (newSpeed > item.speedPx) {
      const timeFrontToFinish = (laneLength - item.pos) / item.speedPx;
      const newPosAtFinish = newSpeed * timeFrontToFinish;
      if (newPosAtFinish > laneLength - minGap) return false;
    }
  }
  return true;
}

function randomBetween(rng, min, max) {
  return min + rng() * (max - min);
}

function pickWeighted(rng, ids, entities) {
  let total = 0;
  const weights = ids.map((id) => {
    const w = Number(entities[id]?.weight);
    const weight = Number.isFinite(w) && w > 0 ? w : 1;
    total += weight;
    return weight;
  });

  let roll = rng() * total;
  for (let i = 0; i < ids.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return ids[i];
  }
  return ids[ids.length - 1];
}

function shuffle(rng, arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * @param {object} options
 * @param {object} options.levelConfig entrada de levels.json para el nivel
 * @param {object} options.entities contenido de entities.json
 * @param {() => number} [options.rng] generador en [0,1) (inyectable para tests)
 */
export function createSpawner({
  levelConfig,
  entities,
  rng = Math.random,
  laneCount = LANE_COUNT,
  laneLength = LANE_LENGTH,
  minGap = MIN_GAP,
}) {
  const level = levelConfig || {};
  const defs = entities || {};

  const spawnInterval = Array.isArray(level.spawnIntervalMs)
    ? level.spawnIntervalMs
    : [1800, 2500];
  const maxOnScreen = level.maxOnScreen ?? 3;
  const badProbability = level.badProbability ?? 0.5;
  const maxBadStreak = level.maxBadStreak ?? 2;
  const maxGoodStreak = level.maxGoodStreak ?? 2;
  const enemySpeedMultiplier = level.enemySpeedMultiplier ?? 1;

  const goodPool = (level.goodPool || []).filter((id) => defs[id]);
  const enemyPool = (level.enemyPool || []).filter((id) => defs[id]);

  let timerMs = INITIAL_DELAY_MS;
  let lastKind = null;
  let streak = 0;
  let nextId = 1;

  function nextInterval() {
    return randomBetween(rng, spawnInterval[0], spawnInterval[1]);
  }

  function chooseKind() {
    let wantBad = rng() < badProbability;

    // Control de rachas
    if (lastKind === 'bad' && streak >= maxBadStreak) wantBad = false;
    else if (lastKind === 'good' && streak >= maxGoodStreak) wantBad = true;

    // Si el pool elegido está vacío, usar el otro
    if (wantBad && enemyPool.length === 0) wantBad = false;
    if (!wantBad && goodPool.length === 0) wantBad = true;
    if (wantBad && enemyPool.length === 0) return null;

    return wantBad ? 'bad' : 'good';
  }

  function buildItem(entityId, lane) {
    const def = defs[entityId];
    const isBad = def.kind === 'bad';
    const speedPx = def.speed * BASE_SPEED * (isBad ? enemySpeedMultiplier : 1);
    const hp = def.hp ?? 1;

    const id = nextId;
    nextId += 1;

    return {
      id,
      entityId,
      kind: def.kind,
      label: def.label,
      fallbackColor: def.fallbackColor,
      frames: Array.isArray(def.frames) ? def.frames : [],
      fps: def.fps ?? 4,
      lane,
      pos: 0,
      speedPx,
      hp,
      maxHp: hp,
      pointsOnDeliver: def.pointsOnDeliver ?? 0,
      pointsPerClick: def.pointsPerClick ?? 0,
      flash: 0,
      age: 0,
    };
  }

  /**
   * Avanza el temporizador. Devuelve un ítem nuevo o null.
   * @param {number} dtMs
   * @param {Array} items todos los ítems activos (cada uno con `lane`, `pos`, `speedPx`)
   */
  function update(dtMs, items) {
    timerMs -= dtMs;
    if (timerMs > 0) return null;

    if (items.length >= maxOnScreen) {
      timerMs = RETRY_DELAY_MS;
      return null;
    }

    const kind = chooseKind();
    if (!kind) {
      timerMs = RETRY_DELAY_MS;
      return null;
    }

    const entityId = pickWeighted(
      rng,
      kind === 'bad' ? enemyPool : goodPool,
      defs
    );
    const def = defs[entityId];
    const newSpeed =
      def.speed * BASE_SPEED * (def.kind === 'bad' ? enemySpeedMultiplier : 1);

    const lanes = shuffle(
      rng,
      Array.from({ length: laneCount }, (_, i) => i)
    );
    const lane = lanes.find((candidate) =>
      canSpawnInLane(
        items.filter((it) => it.lane === candidate),
        newSpeed,
        laneLength,
        minGap
      )
    );

    if (lane === undefined) {
      timerMs = RETRY_DELAY_MS;
      return null;
    }

    // Spawn exitoso: actualizar rachas y reprogramar
    streak = lastKind === kind ? streak + 1 : 1;
    lastKind = kind;
    timerMs = nextInterval();

    return buildItem(entityId, lane);
  }

  function reset() {
    timerMs = INITIAL_DELAY_MS;
    lastKind = null;
    streak = 0;
    nextId = 1;
  }

  /** Crea un \u00edtem concreto (usado por el modo guionado del tutorial). */
  function createItem(entityId, lane) {
    if (!defs[entityId]) return null;
    return buildItem(entityId, lane);
  }

  return { update, reset, createItem };
}
