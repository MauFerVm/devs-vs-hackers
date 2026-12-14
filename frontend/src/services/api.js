/**
 * Cliente de API del Ranking con modo Mock en localStorage (`USE_MOCK_API = true`)
 * y soporte directo para API Gateway + Lambda (`USE_MOCK_API = false`).
 */
import { renewSession, sanitizeNick } from './playerSession.js';

export const MOCK_RANKING_STORAGE_KEY = 'dvh_mock_ranking';
export const TOP_LIMIT = 10;
const VALID_LEVELS = new Set(['1', '2', '3']);

function getRuntimeConfig() {
  const winCfg =
    typeof window !== 'undefined' && window.APP_CONFIG ? window.APP_CONFIG : {};

  const apiUrl = String(
    winCfg.API_URL ?? import.meta.env?.VITE_API_URL ?? ''
  )
    .trim()
    .replace(/\/+$/, '');

  const useMock =
    typeof winCfg.USE_MOCK_API === 'boolean'
      ? winCfg.USE_MOCK_API
      : import.meta.env?.VITE_USE_MOCK_API
        ? import.meta.env.VITE_USE_MOCK_API !== 'false'
        : true;

  return { apiUrl, useMock };
}

function normalizeLevel(level) {
  const key = String(level ?? '1').trim();
  if (!VALID_LEVELS.has(key)) {
    throw new Error(`Nivel inválido: "${level}". Debe ser "1", "2" o "3".`);
  }
  return key;
}

function readMockStore() {
  try {
    const raw = window.localStorage.getItem(MOCK_RANKING_STORAGE_KEY);
    if (!raw) return { '1': [], '2': [], '3': [] };
    const parsed = JSON.parse(raw);
    return {
      '1': Array.isArray(parsed?.['1']) ? parsed['1'] : [],
      '2': Array.isArray(parsed?.['2']) ? parsed['2'] : [],
      '3': Array.isArray(parsed?.['3']) ? parsed['3'] : [],
    };
  } catch {
    return { '1': [], '2': [], '3': [] };
  }
}

function writeMockStore(store) {
  try {
    window.localStorage.setItem(MOCK_RANKING_STORAGE_KEY, JSON.stringify(store));
  } catch (err) {
    console.warn('[api] No se pudo guardar el ranking mock en localStorage:', err);
  }
}

function sortRankingDesc(list) {
  return list.slice().sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return String(a.updatedAt || '').localeCompare(String(b.updatedAt || ''));
  });
}

/**
 * Determina si un puntaje entra al Top 10 del nivel (y mejora la marca previa si el
 * mismo `playerId` ya figuraba en el Top 10).
 */
export function qualifiesForTop10(score, topItems = [], playerId = null) {
  const numericScore = Math.floor(Number(score) || 0);
  if (!Number.isFinite(numericScore) || numericScore <= 0) {
    return false;
  }
  const sorted = sortRankingDesc(topItems).slice(0, TOP_LIMIT);

  if (playerId) {
    const existing = sorted.find((item) => item.playerId === playerId);
    if (existing) {
      return numericScore > existing.score;
    }
  }

  if (sorted.length < TOP_LIMIT) return true;
  const tenthScore = sorted[sorted.length - 1]?.score ?? 0;
  return numericScore > tenthScore;
}

/**
 * GET /ranking?level={1|2|3}
 * Devuelve el array Top 10 ordenado de mayor a menor puntaje.
 */
export async function getRanking(level) {
  const levelKey = normalizeLevel(level);
  const { apiUrl, useMock } = getRuntimeConfig();

  if (useMock) {
    const store = readMockStore();
    return sortRankingDesc(store[levelKey]).slice(0, TOP_LIMIT);
  }

  if (!apiUrl) {
    throw new Error('API_URL no configurada en public/config.js.');
  }

  const res = await fetch(
    `${apiUrl}/ranking?level=${encodeURIComponent(levelKey)}`,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
    }
  );

  if (!res.ok) {
    throw new Error(`Error al consultar ranking (${res.status})`);
  }

  const data = await res.json();
  const items = Array.isArray(data) ? data : data?.items || [];
  return sortRankingDesc(items).slice(0, TOP_LIMIT);
}

/**
 * POST /ranking
 * Registra o actualiza únicamente el mejor puntaje histórico por (level, playerId).
 * Renueva la sesión deslizante del jugador si está vigente.
 */
export async function submitRanking({
  level,
  playerId,
  nick,
  score,
  result = 'defeat',
}) {
  const levelKey = normalizeLevel(level);
  const cleanPlayerId = String(playerId ?? '').trim();
  const cleanNick = sanitizeNick(nick);
  const rawScore = Number(score);
  const numericScore = Number.isFinite(rawScore) ? Math.floor(rawScore) : 0;
  const normalizedResult = result === 'victory' ? 'victory' : 'defeat';

  if (numericScore <= 0) {
    throw new Error('El puntaje debe ser mayor a 0 para registrarse en el ranking.');
  }
  if (!cleanPlayerId) {
    throw new Error('playerId es obligatorio para registrar un puntaje.');
  }
  if (!cleanNick) {
    throw new Error('nick es obligatorio para registrar un puntaje.');
  }

  // Renovar TTL deslizante al guardar un puntaje
  renewSession();

  const { apiUrl, useMock } = getRuntimeConfig();

  if (useMock) {
    const store = readMockStore();
    const levelList = store[levelKey].slice();
    const existingIdx = levelList.findIndex(
      (entry) => entry.playerId === cleanPlayerId
    );
    const nowIso = new Date().toISOString();

    let updated = false;
    let savedItem = null;

    if (existingIdx === -1) {
      savedItem = {
        level: levelKey,
        playerId: cleanPlayerId,
        nick: cleanNick,
        score: numericScore,
        result: normalizedResult,
        updatedAt: nowIso,
      };
      levelList.push(savedItem);
      updated = true;
    } else if (numericScore > levelList[existingIdx].score) {
      // Replica ConditionExpression: attribute_not_exists(score) OR :newScore > score
      savedItem = {
        level: levelKey,
        playerId: cleanPlayerId,
        nick: cleanNick,
        score: numericScore,
        result: normalizedResult,
        updatedAt: nowIso,
      };
      levelList[existingIdx] = savedItem;
      updated = true;
    } else {
      savedItem = levelList[existingIdx];
      updated = false;
    }

    store[levelKey] = sortRankingDesc(levelList);
    writeMockStore(store);

    return {
      updated,
      item: savedItem,
      items: store[levelKey].slice(0, TOP_LIMIT),
    };
  }

  if (!apiUrl) {
    throw new Error('API_URL no configurada en public/config.js.');
  }

  const res = await fetch(`${apiUrl}/ranking`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      level: levelKey,
      playerId: cleanPlayerId,
      nick: cleanNick,
      score: numericScore,
      result: normalizedResult,
    }),
  });

  if (!res.ok) {
    throw new Error(`Error al guardar puntaje en ranking (${res.status})`);
  }

  const data = await res.json();
  const items = Array.isArray(data?.items)
    ? sortRankingDesc(data.items).slice(0, TOP_LIMIT)
    : await getRanking(levelKey);

  return {
    updated: Boolean(data?.updated ?? true),
    item: data?.item || null,
    items,
  };
}
