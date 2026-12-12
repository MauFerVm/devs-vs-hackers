import React, { useMemo, useState, useEffect, useCallback } from 'react';

const LAST_TIP_KEY = 'dvh_last_tip_id';

function readLastTipId() {
  try {
    return window.sessionStorage.getItem(LAST_TIP_KEY);
  } catch {
    return null;
  }
}

function writeLastTipId(tipId) {
  if (!tipId) return;
  try {
    window.sessionStorage.setItem(LAST_TIP_KEY, tipId);
  } catch {
    // Ignorar si sessionStorage está restringido
  }
}

function extractTips(entities) {
  if (!entities || typeof entities !== 'object') return [];
  return Object.entries(entities)
    .filter(([, def]) => def && def.tip && def.tip.title)
    .map(([id, def]) => ({
      id,
      title: def.tip.title,
      whatIs: def.tip.whatIs || '',
      howToAvoid: def.tip.howToAvoid || '',
      accentColor: def.fallbackColor || '#22D3EE',
    }));
}

function pickRandomTip(tips, excludeId) {
  if (!tips.length) return null;
  const pool =
    tips.length > 1 && excludeId
      ? tips.filter((t) => t.id !== excludeId)
      : tips;
  const candidates = pool.length > 0 ? pool : tips;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export default function GameOverModal({
  status = 'defeat', // 'victory' | 'defeat'
  score = 0,
  levelId = '1',
  levelConfig = {},
  entities = {},
  onRetry,
  onExitToMenu,
}) {
  const isVictory = status === 'victory';
  const starsCount = levelConfig?.stars ?? (Number(levelId) || 1);
  const starsDisplay = '⭐'.repeat(starsCount);
  const formattedScore = String(Math.max(0, score)).padStart(6, '0');
  const levelName = levelConfig?.name || `Nivel ${levelId}`;

  const tips = useMemo(() => extractTips(entities), [entities]);

  const [currentTip, setCurrentTip] = useState(() =>
    pickRandomTip(tips, readLastTipId())
  );

  // Si las entidades cambian y aún no había tip, elegir uno
  useEffect(() => {
    if (!currentTip && tips.length > 0) {
      setCurrentTip(pickRandomTip(tips, readLastTipId()));
    }
  }, [tips, currentTip]);

  // Persistir el último tip mostrado en sessionStorage para no repetirlo
  useEffect(() => {
    if (currentTip?.id) {
      writeLastTipId(currentTip.id);
    }
  }, [currentTip]);

  const handleNextTip = useCallback(() => {
    setCurrentTip((prev) => pickRandomTip(tips, prev?.id));
  }, [tips]);

  return (
    <div
      className="gameover-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <section
        className={`cyber-panel gameover-modal ${
          isVictory ? 'is-victory' : 'is-defeat'
        }`}
      >
        {/* Cabecera: Resultado + Nivel + Puntaje */}
        <header className="gameover-header">
          <div className="gameover-status">
            <span className="gameover-tag">
              {isVictory ? '// MISIÓN CUMPLIDA' : '// SERVIDORES COMPROMETIDOS'}
            </span>
            <h2 id="gameover-title" className="gameover-title">
              {isVictory ? '🏆 ¡VICTORIA!' : '💀 DERROTA'}
            </h2>
          </div>

          <div className="gameover-stats">
            <div className="gameover-stat-box">
              <span className="gameover-stat-label">NIVEL</span>
              <span className="gameover-stat-stars" title={levelName}>
                {starsDisplay}
              </span>
              <span className="gameover-stat-sub">{levelName}</span>
            </div>

            <div className="gameover-stat-box">
              <span className="gameover-stat-label">PUNTAJE FINAL</span>
              <span className="gameover-stat-score">{formattedScore}</span>
            </div>
          </div>
        </header>

        {/* Tarjeta Educativa Aleatoria */}
        {currentTip && (
          <article
            className="tip-card"
            style={{ '--tip-accent': currentTip.accentColor }}
            aria-live="polite"
          >
            <div className="tip-card__top">
              <div className="tip-card__heading">
                <span className="tip-card__badge">🛡️ CIBERSEGURIDAD</span>
                <h3 className="tip-card__title">{currentTip.title}</h3>
              </div>

              {tips.length > 1 && (
                <button
                  type="button"
                  className="tip-card__next-btn"
                  onClick={handleNextTip}
                >
                  Ver otro tip →
                </button>
              )}
            </div>

            <div className="tip-card__body">
              <div className="tip-card__block">
                <span className="tip-card__label">¿QUÉ ES?</span>
                <p className="tip-card__text">{currentTip.whatIs}</p>
              </div>

              <div className="tip-card__block">
                <span className="tip-card__label tip-card__label--safe">
                  ¿CÓMO EVITARLO?
                </span>
                <p className="tip-card__text">{currentTip.howToAvoid}</p>
              </div>
            </div>
          </article>
        )}

        {/* Acciones principales */}
        <footer className="gameover-actions">
          <button
            type="button"
            className="cyber-btn cyber-btn--primary"
            onClick={onRetry}
          >
            Reintentar
          </button>
          <button
            type="button"
            className="cyber-btn cyber-btn--secondary"
            onClick={onExitToMenu}
          >
            Menú
          </button>
        </footer>
      </section>
    </div>
  );
}
