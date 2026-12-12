import React, { useEffect, useRef, useState, useCallback } from 'react';
import ProgressBar from './ProgressBar';

export const BOARD_LAYOUT = {
  WIDTH: 960,
  HEIGHT: 540,
  LANE_COUNT: 4,
  PADDING_Y: 22,
  LANE_HEIGHT: 124,
  SERVER_X: 28,
  SERVER_WIDTH: 92,
  SERVER_HEIGHT: 96,
  SERVER_LINE_X: 132,
  SPAWN_X: 932,
  LANE_START_X: 932,
  LANE_LENGTH: 800,
};

/**
 * Convierte el progreso lógico `pos` (0 en la entrada derecha .. LANE_LENGTH en el servidor izquierdo)
 * a coordenada X del canvas (dibujado de derecha a izquierda).
 */
export function lanePosToX(pos) {
  return BOARD_LAYOUT.SPAWN_X - pos;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Dibuja un servidor cyberpunk idéntico en el extremo izquierdo de un carril.
 */
function drawServerUnit(ctx, x, centerY, width, height, pulsePhase) {
  const y = Math.round(centerY - height / 2);

  // Conector de entrada en el lateral derecho (mirando hacia el carril)
  ctx.fillStyle = '#0E7490';
  ctx.fillRect(x + width, Math.round(centerY - 10), 12, 20);
  ctx.fillStyle = '#22D3EE';
  ctx.fillRect(x + width, Math.round(centerY - 3), 12, 6);

  // Sombra / resplandor base del rack
  ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
  drawRoundedRect(ctx, x - 3, y - 3, width + 6, height + 6, 10);
  ctx.fill();

  // Chasis principal del servidor
  ctx.fillStyle = '#0B132B';
  drawRoundedRect(ctx, x, y, width, height, 8);
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = '#22D3EE';
  ctx.stroke();

  // Cabezal superior del rack
  ctx.fillStyle = '#132046';
  ctx.fillRect(x + 6, y + 6, width - 12, 12);
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(x + 10, y + 10, 26, 4);

  // LEDs superiores idénticos en todos los servidores
  const ledOn = Math.sin(pulsePhase) > -0.25;
  ctx.fillStyle = ledOn ? '#34D399' : '#065F46';
  ctx.fillRect(x + width - 24, y + 10, 5, 4);
  ctx.fillStyle = '#22D3EE';
  ctx.fillRect(x + width - 15, y + 10, 5, 4);

  // 3 módulos / blades idénticos dentro del servidor
  for (let b = 0; b < 3; b += 1) {
    const bladeY = y + 24 + b * 22;
    ctx.fillStyle = '#111C3D';
    ctx.fillRect(x + 8, bladeY, width - 16, 17);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 8.5, bladeY + 0.5, width - 17, 16);

    // Ranuras de ventilación
    ctx.fillStyle = '#1E293B';
    for (let slot = 0; slot < 4; slot += 1) {
      ctx.fillRect(x + 13 + slot * 9, bladeY + 5, 6, 7);
    }

    // Indicadores LED de actividad por blade
    ctx.fillStyle = '#34D399';
    ctx.fillRect(x + width - 26, bladeY + 6, 5, 5);
    ctx.fillStyle = b === 1 && !ledOn ? '#0E7490' : '#22D3EE';
    ctx.fillRect(x + width - 18, bladeY + 6, 5, 5);
  }
}

/**
 * Renderiza el tablero lógico 960x540 con los 4 carriles horizontales y 4 servidores fijos.
 */
export function drawBoard(ctx, elapsedSec = 0) {
  const {
    WIDTH,
    HEIGHT,
    LANE_COUNT,
    PADDING_Y,
    LANE_HEIGHT,
    SPAWN_X,
    SERVER_LINE_X,
    SERVER_X,
    SERVER_WIDTH,
    SERVER_HEIGHT,
  } = BOARD_LAYOUT;

  ctx.imageSmoothingEnabled = false;

  // Fondo base oscuro cyberpunk
  ctx.fillStyle = '#060919';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Grilla sutil de fondo
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.05)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= WIDTH; gx += 32) {
    ctx.beginPath();
    ctx.moveTo(gx + 0.5, 0);
    ctx.lineTo(gx + 0.5, HEIGHT);
    ctx.stroke();
  }
  for (let gy = 0; gy <= HEIGHT; gy += 32) {
    ctx.beginPath();
    ctx.moveTo(0, gy + 0.5);
    ctx.lineTo(WIDTH, gy + 0.5);
    ctx.stroke();
  }

  // Dibujar los 4 carriles horizontales (servidores a la izquierda, entrada a la derecha)
  for (let i = 0; i < LANE_COUNT; i += 1) {
    const laneTop = PADDING_Y + i * LANE_HEIGHT;
    const laneCenterY = laneTop + LANE_HEIGHT / 2;
    const trackTop = laneTop + 8;
    const trackHeight = LANE_HEIGHT - 16;

    // Superficie del carril (simétrica de x=18 a x=942)
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(13, 22, 48, 0.82)' : 'rgba(10, 17, 38, 0.82)';
    drawRoundedRect(
      ctx,
      SERVER_X - 10,
      trackTop,
      SPAWN_X - SERVER_X + 20,
      trackHeight,
      10
    );
    ctx.fill();

    // Borde del carril
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Línea guía central de tráfico de datos (derecha -> izquierda)
    ctx.save();
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(SERVER_LINE_X + 8, laneCenterY);
    ctx.lineTo(SPAWN_X - 18, laneCenterY);
    ctx.stroke();
    ctx.restore();

    // Nodo de entrada derecho del carril (barra magenta donde nacen los ítems)
    ctx.fillStyle = 'rgba(255, 31, 142, 0.16)';
    drawRoundedRect(ctx, SPAWN_X - 12, laneCenterY - 26, 14, 52, 4);
    ctx.fill();
    ctx.fillStyle = '#FF1F8E';
    ctx.fillRect(SPAWN_X - 7, Math.round(laneCenterY - 14), 4, 28);
  }

  // Línea vertical punteada de perímetro / firewall a la izquierda (delante de los servidores)
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SERVER_LINE_X, PADDING_Y + 6);
  ctx.lineTo(SERVER_LINE_X, HEIGHT - PADDING_Y - 6);
  ctx.stroke();
  ctx.restore();

  // Dibujar los 4 servidores idénticos fijos en el extremo izquierdo de cada carril
  const pulsePhase = elapsedSec * 3.2;
  for (let i = 0; i < LANE_COUNT; i += 1) {
    const laneCenterY = PADDING_Y + i * LANE_HEIGHT + LANE_HEIGHT / 2;
    drawServerUnit(
      ctx,
      SERVER_X,
      laneCenterY,
      SERVER_WIDTH,
      SERVER_HEIGHT,
      pulsePhase
    );
  }

  // Marco perimetral del tablero 960x540
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, WIDTH - 2, HEIGHT - 2);
}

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
  levelConfig = {},
  isOrientationBlocked = false,
  onExitToMenu,
}) {
  const maxLives = levelConfig?.lives ?? 5;
  const goalGoodItems = levelConfig?.goalGoodItems ?? 10;
  const starsCount = levelConfig?.stars ?? (Number(levelId) || 1);

  const [lives, setLives] = useState(maxLives);
  const [goodReceived, setGoodReceived] = useState(0);
  const [score, setScore] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const canvasRef = useRef(null);
  const elapsedRef = useRef(0);

  // Reiniciar estado de HUD si cambia el nivel o se reinicia partida
  const handleRestart = useCallback(() => {
    setLives(maxLives);
    setGoodReceived(0);
    setScore(0);
    elapsedRef.current = 0;
    setIsPaused(false);
  }, [maxLives]);

  useEffect(() => {
    handleRestart();
  }, [levelId, handleRestart]);

  // Atajos de teclado P y Escape para pausar/reanudar
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.repeat || isOrientationBlocked) return;
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setIsPaused((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOrientationBlocked]);

  // El loop del canvas se detiene tanto en pausa manual como si RotateOverlay está activo
  const isLoopPaused = isPaused || isOrientationBlocked;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    // Render inmediato del estado actual aunque esté pausado
    drawBoard(ctx, elapsedRef.current);

    if (isLoopPaused) {
      return undefined;
    }

    let rafId = null;
    let lastTime = performance.now();

    const frame = (now) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      elapsedRef.current += dt;

      drawBoard(ctx, elapsedRef.current);
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [isLoopPaused]);

  const formattedScore = String(Math.max(0, score)).padStart(6, '0');
  const starsDisplay = '⭐'.repeat(starsCount);

  return (
    <main className="game-screen">
      {/* HUD Superior */}
      <header className="game-hud" aria-label="Estado de la partida">
        {/* Vidas (5 escudos) */}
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

        {/* Barra de progreso hacia la meta */}
        <div className="hud-block hud-goal">
          <span className="hud-label">META ARCHIVOS</span>
          <ProgressBar
            value={goodReceived}
            max={goalGoodItems}
            variant="hud"
            inlineLabel={`${goodReceived} / ${goalGoodItems}`}
          />
        </div>

        {/* Puntaje formateado con ceros + Estrellas + Pausa */}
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
            className={`hud-pause-btn ${isPaused ? 'is-active' : ''}`}
            onClick={() => setIsPaused((prev) => !prev)}
            aria-pressed={isPaused}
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
    </main>
  );
}
