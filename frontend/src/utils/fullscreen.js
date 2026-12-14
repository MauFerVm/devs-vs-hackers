/**
 * Utilidades para la Fullscreen API estandar con fallback WebKit
 * y manejo silencioso de errores (por ejemplo, Safari iOS).
 */

export function isFullscreenActive() {
  try {
    if (typeof document === 'undefined') return false;
    return Boolean(
      document.fullscreenElement || document.webkitFullscreenElement
    );
  } catch {
    return false;
  }
}

export function isCoarsePointer() {
  try {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return false;
    }
    return window.matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}

export function tryEnterFullscreen(target) {
  try {
    if (typeof document === 'undefined') return false;
    if (isFullscreenActive()) return true;

    const el = target || document.documentElement;
    if (!el) return false;

    const request = el.requestFullscreen || el.webkitRequestFullscreen;
    if (typeof request !== 'function') return false;

    const maybePromise = request.call(el);
    if (maybePromise && typeof maybePromise.catch === 'function') {
      maybePromise.catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

export function tryExitFullscreen() {
  try {
    if (typeof document === 'undefined') return false;
    if (!isFullscreenActive()) return true;

    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (typeof exit !== 'function') return false;

    const maybePromise = exit.call(document);
    if (maybePromise && typeof maybePromise.catch === 'function') {
      maybePromise.catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

export function toggleFullscreen(target) {
  if (isFullscreenActive()) {
    return tryExitFullscreen();
  }
  return tryEnterFullscreen(target);
}

export function subscribeFullscreenChange(callback) {
  if (typeof document === 'undefined' || typeof callback !== 'function') {
    return () => {};
  }

  const listener = () => {
    callback(isFullscreenActive());
  };

  document.addEventListener('fullscreenchange', listener);
  document.addEventListener('webkitfullscreenchange', listener);

  return () => {
    document.removeEventListener('fullscreenchange', listener);
    document.removeEventListener('webkitfullscreenchange', listener);
  };
}
