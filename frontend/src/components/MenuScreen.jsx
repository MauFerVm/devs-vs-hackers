import React, { useState, useEffect } from 'react';
import {
  NICK_MIN_LENGTH,
  NICK_MAX_LENGTH,
  sanitizeNick,
} from '../services/playerSession.js';
import {
  isFullscreenActive,
  subscribeFullscreenChange,
  toggleFullscreen,
} from '../utils/fullscreen.js';
import {
  isMuted,
  subscribeMuteChange,
  toggleMute,
} from '../services/audio.js';

const LEVEL_KEYS = ['1', '2', '3'];
const DEFAULT_GOALS = { '1': 10, '2': 20, '3': 30 };
const DEFAULT_NAMES = {
  '1': 'Junior Firewall',
  '2': 'SOC Analyst',
  '3': 'Zero-Day Crisis',
};

export default function MenuScreen({
  levels = {},
  selectedLevel = '1',
  onSelectLevel,
  onPlay,
  onTutorial,
  onRanking,
  activeNick = null,
  onSaveNick = null,
}) {
  const [isEditingNick, setIsEditingNick] = useState(false);
  const [nickDraft, setNickDraft] = useState(activeNick || '');
  const [nickError, setNickError] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(isFullscreenActive);
  const [muted, setMutedState] = useState(isMuted);

  useEffect(() => subscribeFullscreenChange(setIsFullscreen), []);
  useEffect(() => subscribeMuteChange(setMutedState), []);

  useEffect(() => {
    setNickDraft(activeNick || '');
    if (!activeNick) {
      setIsEditingNick(false);
    }
  }, [activeNick]);

  const currentLevelData = levels[selectedLevel] || {};
  const currentGoal =
    currentLevelData.goalGoodItems ?? DEFAULT_GOALS[selectedLevel] ?? 10;
  const currentName =
    currentLevelData.name ?? DEFAULT_NAMES[selectedLevel] ?? '';

  const handleOpenEdit = () => {
    setNickDraft(activeNick || '');
    setNickError('');
    setIsEditingNick(true);
  };

  const handleCancelEdit = () => {
    setNickDraft(activeNick || '');
    setNickError('');
    setIsEditingNick(false);
  };

  const handleSubmitNick = (e) => {
    e.preventDefault();
    const cleaned = sanitizeNick(nickDraft);
    if (cleaned.length < NICK_MIN_LENGTH) {
      setNickError(`Mínimo ${NICK_MIN_LENGTH} caracteres.`);
      return;
    }
    if (onSaveNick) {
      onSaveNick(cleaned);
    }
    setNickError('');
    setIsEditingNick(false);
  };

  return (
    <main className="cyber-screen menu-screen">
      <div className="cyber-bg-grid" aria-hidden="true" />

      <section className="cyber-panel menu-panel">
        <div className="menu-corner-controls">
          <button
            type="button"
            className={`fullscreen-icon-btn ${muted ? 'is-muted' : ''}`}
            onClick={() => toggleMute()}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            aria-pressed={muted}
            title={muted ? 'Activar sonido' : 'Silenciar sonido'}
          >
            {muted ? '\u{1F507}' : '\u{1F50A}'}
          </button>
          <button
            type="button"
            className={`fullscreen-icon-btn ${isFullscreen ? 'is-active' : ''}`}
            onClick={() => toggleFullscreen()}
            aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            aria-pressed={isFullscreen}
            title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          >
            ⛶
          </button>
        </div>

        <header className="menu-header">
          <span className="menu-tag">// CYBER DEFENSE ARCADE</span>
          <h1 className="menu-title">
            <span className="brand-devs">DEVS</span>{' '}
            <span className="brand-vs">vs</span>{' '}
            <span className="brand-hackers">
              HACKERS<span className="brand-cursor">_</span>
            </span>
          </h1>
          <p className="menu-tagline">
            Dejá pasar los archivos legítimos. Destruí el malware antes de que impacte tus servidores.
          </p>
        </header>

        {activeNick && !isEditingNick && (
          <div className="menu-nick-badge">
            <span>
              Agente activo: <strong>{activeNick}</strong>
            </span>
            {onSaveNick && (
              <button
                type="button"
                className="menu-nick-change"
                onClick={handleOpenEdit}
              >
                Cambiar
              </button>
            )}
          </div>
        )}

        {activeNick && isEditingNick && (
          <form className="menu-nick-editor" onSubmit={handleSubmitNick}>
            <input
              type="text"
              className="cyber-input menu-nick-input"
              value={nickDraft}
              onChange={(e) => {
                setNickDraft(e.target.value);
                if (nickError) setNickError('');
              }}
              maxLength={NICK_MAX_LENGTH}
              placeholder="Tu nick..."
              aria-label="Editar nick"
              autoFocus
            />
            <button type="submit" className="menu-nick-btn menu-nick-btn--save">
              Guardar
            </button>
            <button
              type="button"
              className="menu-nick-btn menu-nick-btn--cancel"
              onClick={handleCancelEdit}
            >
              Cancelar
            </button>
            {nickError && (
              <span className="menu-nick-error" role="alert">
                {nickError}
              </span>
            )}
          </form>
        )}

        <div className="difficulty-section">
          <div className="difficulty-header">
            <span className="difficulty-label">SELECCIONÁ DIFICULTAD</span>
            <span className="difficulty-goal-summary">
              {currentName} · Meta: <strong>{currentGoal}</strong> archivos buenos
            </span>
          </div>

          <div
            className="difficulty-grid"
            role="radiogroup"
            aria-label="Selector de dificultad"
          >
            {LEVEL_KEYS.map((lvlKey) => {
              const lvl = levels[lvlKey] || {};
              const starsCount = lvl.stars ?? Number(lvlKey);
              const starsText = '⭐'.repeat(starsCount);
              const goal = lvl.goalGoodItems ?? DEFAULT_GOALS[lvlKey];
              const name = lvl.name ?? DEFAULT_NAMES[lvlKey];
              const isSelected = String(selectedLevel) === lvlKey;

              return (
                <button
                  key={lvlKey}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`difficulty-card ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => onSelectLevel(lvlKey)}
                >
                  <span className="difficulty-card__stars">
                    {lvlKey} {starsText}
                  </span>
                  <span className="difficulty-card__name">{name}</span>
                  <span className="difficulty-card__goal">
                    Meta: {goal} archivos
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <nav className="menu-actions" aria-label="Menú principal">
          <button
            type="button"
            className="cyber-btn cyber-btn--primary cyber-btn--play"
            onClick={onPlay}
          >
            Jugar
          </button>
          <div className="menu-actions__secondary">
            <button
              type="button"
              className="cyber-btn cyber-btn--secondary"
              onClick={onTutorial}
            >
              Tutorial
            </button>
            <button
              type="button"
              className="cyber-btn cyber-btn--secondary"
              onClick={onRanking}
            >
              Ranking
            </button>
          </div>
        </nav>
      </section>
    </main>
  );
}
