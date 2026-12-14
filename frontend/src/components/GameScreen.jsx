import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from 'react';
import ProgressBar from './ProgressBar';
import GameOverModal from './GameOverModal';
import {
  BOARD_LAYOUT,
  createGameEngine,
  startGameLoop,
} from '../game/engine.js';
import {
  isFullscreenActive,
  subscribeFullscreenChange,
  toggleFullscreen,
} from '../utils/fullscreen.js';
import {
  isMuted,
  playGoodSaved,
  playServerHit,
  subscribeMuteChange,
  toggleMute,
} from '../services/audio.js';

function ShieldIcon({ active }) {
  return (
    <svg
      className={`hud-life-icon ${active ? 'is-active' : 'is-lost'}`}
      width="22"
      height="24"
      viewBox="0 0 22 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M11 2L3 5.4V11.5C3 16.8 6.4 21.5 11 22.8C15.6 21.5 19 16.8 19 11.5V5.4L11 2Z"
        fill={active ? 'rgba(255, 31, 142, 0.25)' : 'rgba(30, 41, 59, 0.35)'}
        stroke={active ? '#FF1F8E' : '#475569'}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {active && (
        <path
          d="M11 6.2L6.8 8V11.4C6.8 14.5 8.6 17.2 11 18.2C13.4 17.2 15.2 14.5 15.2 11.4V8L11 6.2Z"
          fill="#FF1F8E"
        />
      )}
    </svg>
  );
}

export default function GameScreen({
  levelId = '1',
  levelConfig,
  entities,
  sprites,
  isOrientationBlocked = false,
  onSessionChange,
  onExitToMenu,
}) {
  const maxLives = levelConfig?.lives ?? 5;
  const goalGoodItems = levelConfig?.goalGoodItems ?? 10;
  const starsCount = levelConfig?.stars ?? (Number(levelId) || 1);

  // El engine es la fuente de verdad; el HUD refleja su snapshot solo cuando cambia
  const [hud, setHud] = useState({
    lives: maxLives,
    score: 0,
    goodReceived: 0,
    status: 'playing',
  });
  const [isPaused, setIsPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(isFullscreenActive);
  const [muted, setMutedState] = useState(isMuted);

  useEffect(() => subscribeFullscreenChange(setIsFullscreen), []);
  useEffect(() => subscribeMuteChange(setMutedState), []);

  const canvasRef = useRef(null);

  // Un engine nuevo por nivel (o si cambian las definiciones cargadas)
  const engine = useMemo(
    () =>
      createGameEngine({
        levelConfig,
        entities,
        sprites,
        onChange: setHud,
        onEvent: (ev) => {
          if (ev.type === 'goodSaved') playGoodSaved();
          else if (ev.type === 'serverHit') playServerHit();
        },
      }),
    [levelConfig, entities, sprites]
  );

  const { lives, score, goodReceived, status } = hud;
  const isGameEnded = status !== 'playing';

  // Reiniciar engine (y HUD vía onChange) si cambia el nivel o se reinicia partida
  const handleRestart = useCallback(() => {
    engine.reset();
    setIsPaused(false);
  }, [engine]);

  useEffect(() => {
    handleRestart();
  }, [levelId, handleRestart]);

  // Atajos de teclado P y Escape para pausar/reanudar
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.repeat || isOrientationBlocked || isGameEnded) return;
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setIsPaused((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOrientationBlocked, isGameEnded]);

  // El loop se detiene en pausa manual, con RotateOverlay activo o al terminar la partida
  const isLoopPaused = isPaused || isOrientationBlocked || isGameEnded;

  // pointerdown (mouse + táctil): convierte coordenadas de pantalla a lógicas 960x540
  const handlePointerDown = useCallback(
    (e) => {
      if (isLoopPaused) return;
      e.preventDefault();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const x = ((e.clientX - rect.left) * BOARD_LAYOUT.WIDTH) / rect.width;
      const y = ((e.clientY - rect.top) * BOARD_LAYOUT.HEIGHT) / rect.height;
      engine.handlePointer(x, y);
      // Render inmediato para feedback sin esperar al siguiente frame
      const ctx = canvas.getContext('2d');
      if (ctx) engine.render(ctx);
    },
    [engine, isLoopPaused]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    // Render inmediato del estado actual (también estando pausado)
    engine.render(ctx);

    if (isLoopPaused) return undefined;

    return startGameLoop((dt) => {
      engine.update(dt);
      engine.render(ctx);
    });
  }, [engine, isLoopPaused]);

  const formattedScore = String(Math.max(0, score)).padStart(6, '0');
  const starsDisplay = '⭐'.repeat(starsCount);

  return (
    <main className="game-screen">
      {/* HUD Superior */}
      <header className="game-hud" aria-label="Estado de la partida">
        <div
          className="hud-block hud-lives"
          aria-label={`Vidas: ${lives} de ${maxLives}`}
          title={`Vidas: ${lives} / ${maxLives}`}
        >
          <span className="hud-label">VIDAS</span>
          <div className="hud-lives__list">
            {Array.from({ length: maxLives }, (_, idx) => (
              <ShieldIcon key={idx} active={idx < lives} />
            ))}
          </div>
        </div>

        <div className="hud-block hud-goal">
          <span className="hud-label">META ARCHIVOS</span>
          <ProgressBar
            value={goodReceived}
            max={goalGoodItems}
            variant="hud"
            inlineLabel={`${goodReceived} / ${goalGoodItems}`}
          />
        </div>

        <div className="hud-block hud-right">
          <div className="hud-score" aria-label={`Puntaje: ${score}`}>
            <span className="hud-label">PUNTAJE</span>
            <span className="hud-score__value">{formattedScore}</span>
          </div>

          <div
            className="hud-stars"
            aria-label={`Nivel ${levelId} (${starsCount} estrellas)`}
            title={levelConfig?.name || `Nivel ${levelId}`}
          >
            {starsDisplay}
          </div>

          <button
            type="button"
            className={`hud-pause-btn hud-fullscreen-btn ${muted ? 'is-muted' : ''}`}
            onClick={() => toggleMute()}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            aria-pressed={muted}
            title={muted ? 'Activar sonido' : 'Silenciar sonido'}
          >
            {muted ? '\u{1F507}' : '\u{1F50A}'}
          </button>

          <button
            type="button"
            className={`hud-pause-btn hud-fullscreen-btn ${isFullscreen ? 'is-active' : ''}`}
            onClick={() => toggleFullscreen()}
            aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            aria-pressed={isFullscreen}
            title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          >
            ⛶
          </button>

          <button
            type="button"
            className={`hud-pause-btn ${isPaused ? 'is-active' : ''}`}
            onClick={() => setIsPaused((prev) => !prev)}
            aria-pressed={isPaused}
            disabled={isGameEnded}
            title="Pausar (P / Esc)"
          >
            {isPaused ? '▶ Reanudar' : '⏸ Pausa'}
          </button>
        </div>
      </header>

      {/* Escenario con escalado 16:9 exacto sin deformación */}
      <section className="game-stage">
        <div className="game-canvas-wrap">
          <canvas
            ref={canvasRef}
            width={BOARD_LAYOUT.WIDTH}
            height={BOARD_LAYOUT.HEIGHT}
            className="game-canvas"
            onPointerDown={handlePointerDown}
          />

          {isPaused && (
            <div
              className="pause-overlay"
              role="dialog"
              aria-modal="true"
              aria-label="Juego en pausa"
            >
              <div className="cyber-panel pause-modal">
                <span className="menu-tag">// SISTEMA DETENIDO</span>
                <h2 className="pause-modal__title">PAUSA</h2>
                <p className="pause-modal__hint">
                  Presioná <kbd>P</kbd> o <kbd>Esc</kbd> para continuar
                </p>
                <div className="pause-modal__actions">
                  <button
                    type="button"
                    className="cyber-btn cyber-btn--primary"
                    onClick={() => setIsPaused(false)}
                  >
                    Reanudar
                  </button>
                  <button
                    type="button"
                    className="cyber-btn cyber-btn--secondary"
                    onClick={handleRestart}
                  >
                    Reiniciar Nivel
                  </button>
                  <button
                    type="button"
                    className="cyber-btn cyber-btn--secondary"
                    onClick={onExitToMenu}
                  >
                    Salir al Menú
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
      {isGameEnded && (
        <GameOverModal
          status={status}
          score={score}
          levelId={levelId}
          levelConfig={levelConfig}
          entities={entities}
          onSessionChange={onSessionChange}
          onRetry={handleRestart}
          onExitToMenu={onExitToMenu}
        />
      )}
    </main>
  );
}
