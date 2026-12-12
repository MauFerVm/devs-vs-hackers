import React from 'react';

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
  onChangeNick = null,
}) {
  const currentLevelData = levels[selectedLevel] || {};
  const currentGoal =
    currentLevelData.goalGoodItems ?? DEFAULT_GOALS[selectedLevel] ?? 10;
  const currentName =
    currentLevelData.name ?? DEFAULT_NAMES[selectedLevel] ?? '';

  return (
    <main className="cyber-screen menu-screen">
      <div className="cyber-bg-grid" aria-hidden="true" />

      <section className="cyber-panel menu-panel">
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

        {activeNick && (
          <div className="menu-nick-badge">
            <span>
              Agente activo: <strong>{activeNick}</strong>
            </span>
            {onChangeNick && (
              <button
                type="button"
                className="menu-nick-change"
                onClick={onChangeNick}
              >
                Cambiar
              </button>
            )}
          </div>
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
