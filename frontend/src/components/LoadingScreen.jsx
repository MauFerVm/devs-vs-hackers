import React, { useEffect, useState, useCallback } from 'react';
import ProgressBar from './ProgressBar';
import { preloadGameAssets } from '../game/assets';

export default function LoadingScreen({ onComplete }) {
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  const runPreload = useCallback(() => {
    let cancelled = false;
    let completionTimer = null;

    setError(null);
    setProgress(0);

    preloadGameAssets((pct) => {
      if (!cancelled) {
        setProgress(pct);
      }
    })
      .then((assets) => {
        if (cancelled) return;
        setProgress(100);
        // Breve pausa para que el jugador perciba el 100% antes de pasar al menú
        completionTimer = window.setTimeout(() => {
          if (!cancelled) {
            onComplete(assets);
          }
        }, 350);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('[LoadingScreen] Error precargando recursos:', err);
          setError(err.message || 'No se pudieron cargar los recursos del juego.');
        }
      });

    return () => {
      cancelled = true;
      if (completionTimer) {
        window.clearTimeout(completionTimer);
      }
    };
  }, [onComplete]);

  useEffect(() => {
    const cleanup = runPreload();
    return cleanup;
  }, [runPreload, attempt]);

  return (
    <main className="cyber-screen loading-screen">
      <div className="cyber-bg-grid" aria-hidden="true" />
      <section className="cyber-panel loading-panel" aria-live="polite">
        <div className="loading-brand">
          <span className="brand-devs">DEVS</span>{' '}
          <span className="brand-vs">vs</span>{' '}
          <span className="brand-hackers">
            HACKERS<span className="brand-cursor">_</span>
          </span>
        </div>

        <p className="loading-subtitle">INICIALIZANDO DEFENSAS DE RED</p>

        {!error ? (
          <ProgressBar
            value={progress}
            max={100}
            variant="loading"
            bottomLabel={`Loading... ${progress}%`}
          />
        ) : (
          <div className="loading-error">
            <p className="loading-error__msg">Error: {error}</p>
            <button
              type="button"
              className="cyber-btn cyber-btn--primary"
              onClick={() => setAttempt((n) => n + 1)}
            >
              Reintentar
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
