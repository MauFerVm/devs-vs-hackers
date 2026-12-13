/**
 * Gestión de sesión del jugador en localStorage con expiración deslizante (Sliding TTL).
 * Clave: `dvh_player_session` -> { playerId, nick, expiresAt }
 */

export const SESSION_STORAGE_KEY = 'dvh_player_session';
export const SESSION_TTL_HOURS = 24;
export const NICK_MIN_LENGTH = 2;
export const NICK_MAX_LENGTH = 16;

function computeExpiresAt(now = Date.now()) {
  return now + SESSION_TTL_HOURS * 3600 * 1000;
}

/**
 * Genera un UUID v4 compatible tanto con contextos seguros (crypto.randomUUID)
 * como con pruebas en red local por HTTP (fallback con getRandomValues / Math.random).
 */
export function generatePlayerId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  // RFC 4122 v4 bits
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Limpia espacios redundantes y caracteres de control, acotando la longitud máxima.
 */
export function sanitizeNick(rawNick) {
  if (typeof rawNick !== 'string') return '';
  return rawNick
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NICK_MAX_LENGTH);
}

function readRawSession() {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed.playerId !== 'string' ||
      !parsed.playerId ||
      typeof parsed.nick !== 'string' ||
      !parsed.nick ||
      typeof parsed.expiresAt !== 'number'
    ) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeRawSession(session) {
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch (err) {
    console.warn('[playerSession] No se pudo escribir en localStorage:', err);
  }
}

export function clearSession() {
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignorar errores de acceso a storage
  }
}

/**
 * Obtiene la sesión vigente.
 * - Si existe y `Date.now() < expiresAt`, renueva `expiresAt` automáticamente (Sliding TTL).
 * - Si expiró (`Date.now() >= expiresAt`), la elimina de localStorage y devuelve `null`.
 */
export function getSession() {
  const existing = readRawSession();
  if (!existing) return null;

  const now = Date.now();
  if (now >= existing.expiresAt) {
    clearSession();
    return null;
  }

  const renewed = {
    playerId: existing.playerId,
    nick: existing.nick,
    expiresAt: computeExpiresAt(now),
  };
  writeRawSession(renewed);
  return renewed;
}

/**
 * Renueva `expiresAt` si la sesión actual sigue vigente (ej. al enviar un puntaje).
 */
export function renewSession() {
  return getSession();
}

/**
 * Crea o actualiza el nick de la sesión:
 * - Si hay una sesión vigente, CONSERVA el mismo `playerId` y renueva `expiresAt`.
 * - Si no hay sesión o había expirado, genera un nuevo `playerId` (UUID).
 */
export function saveSessionNick(rawNick) {
  const nick = sanitizeNick(rawNick);
  if (nick.length < NICK_MIN_LENGTH) {
    throw new Error(`El nick debe tener al menos ${NICK_MIN_LENGTH} caracteres.`);
  }

  const now = Date.now();
  const existing = readRawSession();
  const hasValidSession = existing && now < existing.expiresAt;

  const session = {
    playerId: hasValidSession ? existing.playerId : generatePlayerId(),
    nick,
    expiresAt: computeExpiresAt(now),
  };

  writeRawSession(session);
  return session;
}
