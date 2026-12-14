/**
 * Servicio centralizado de audio para Devs vs Hackers.
 * Maneja precarga, superposicion limpia (pool de nodos), volumenes balanceados,
 * persistencia de estado mute en localStorage y manejo silencioso de errores.
 */

export const AUDIO_MUTE_STORAGE_KEY = 'dvh_audio_muted';

const POOL_SIZE = 5;

const SOUND_CONFIG = {
  goodSaved: {
    src: '/audio/good-saved.mp3',
    volume: 0.45,
    overlap: true,
  },
  serverHit: {
    src: '/audio/server-hit.mp3',
    volume: 0.75,
    overlap: true,
  },
  victory: {
    src: '/audio/victory.mp3',
    volume: 0.8,
    overlap: false,
  },
  defeat: {
    src: '/audio/defeat.mp3',
    volume: 0.8,
    overlap: false,
  },
};

const pools = new Map();
const muteListeners = new Set();

function readStoredMuted() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(AUDIO_MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeStoredMuted(value) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      AUDIO_MUTE_STORAGE_KEY,
      value ? 'true' : 'false'
    );
  } catch {
    // Ignorar si localStorage esta restringido
  }
}

let mutedState = readStoredMuted();

function notifyMuteListeners() {
  for (const listener of muteListeners) {
    try {
      listener(mutedState);
    } catch {
      // Ignorar errores de suscriptores
    }
  }
}

function createAudioNode(src, volume) {
  if (typeof Audio === 'undefined') return null;
  try {
    const audio = new Audio(src);
    audio.preload = 'auto';
    audio.volume = volume;
    return audio;
  } catch {
    return null;
  }
}

function getPool(key) {
  if (pools.has(key)) return pools.get(key);

  const cfg = SOUND_CONFIG[key];
  if (!cfg) return null;

  const size = cfg.overlap ? POOL_SIZE : 1;
  const nodes = [];
  for (let i = 0; i < size; i += 1) {
    const node = createAudioNode(cfg.src, cfg.volume);
    if (node) nodes.push(node);
  }

  const entry = { nodes, cursor: 0, cfg };
  pools.set(key, entry);
  return entry;
}

function stopAllActiveSounds() {
  for (const entry of pools.values()) {
    for (const node of entry.nodes) {
      try {
        node.pause();
        node.currentTime = 0;
      } catch {
        // Ignorar errores de estado de reproduccion
      }
    }
  }
}

function playSound(key) {
  if (mutedState) return;

  try {
    const entry = getPool(key);
    if (!entry || entry.nodes.length === 0) return;

    let target = null;
    if (entry.cfg.overlap) {
      target =
        entry.nodes.find((node) => node.paused || node.ended) ||
        entry.nodes[entry.cursor % entry.nodes.length];
      entry.cursor = (entry.cursor + 1) % entry.nodes.length;
    } else {
      target = entry.nodes[0];
    }

    target.volume = entry.cfg.volume;
    target.muted = false;
    try {
      target.currentTime = 0;
    } catch {
      // Algunos navegadores lanzan error si la metadata aun no cargo
    }

    const playPromise = target.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }
  } catch {
    // Fallo silencioso ante bloqueos de autoplay o archivos faltantes
  }
}

export function isMuted() {
  return mutedState;
}

export function setMuted(nextMuted) {
  const normalized = Boolean(nextMuted);
  if (normalized === mutedState) return mutedState;

  mutedState = normalized;
  writeStoredMuted(mutedState);
  if (mutedState) {
    stopAllActiveSounds();
  }
  notifyMuteListeners();
  return mutedState;
}

export function toggleMute() {
  return setMuted(!mutedState);
}

export function subscribeMuteChange(callback) {
  if (typeof callback !== 'function') return () => {};
  muteListeners.add(callback);
  return () => {
    muteListeners.delete(callback);
  };
}

export function playGoodSaved() {
  playSound('goodSaved');
}

export function playServerHit() {
  playSound('serverHit');
}

export function playVictory() {
  playSound('victory');
}

export function playDefeat() {
  playSound('defeat');
}
