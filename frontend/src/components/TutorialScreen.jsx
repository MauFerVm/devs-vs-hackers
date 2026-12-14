import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BOARD_LAYOUT,
  createGameEngine,
  startGameLoop,
} from '../game/engine.js';

const SPAWN_DELAY_SEC = 0.5; // pausa antes de lanzar el ítem de cada paso
const RETRY_DELAY_SEC = 1.1; // pausa antes de repetir un paso fallido
const SUCCESS_DELAY_SEC = 1.0; // pausa tras completar un paso
const TOTAL_STEPS = 4;

const STEPS = [
  {
    entityId: 'file_good',
    lane: 1,
    title: 'Ítem bueno',
    text: 'Este archivo es legítimo. NO lo toques: dejalo llegar al servidor para sumar progreso y puntos.',
  },
  {
    entityId: 'mail_virus',
    lane: 2,
    title: 'Enemigo de 1 clic',
    text: 'Esto es malware (correo phishing). Hacé clic o tocalo para destruirlo antes de que llegue al servidor.',
  },
  {
    entityId: 'ransomware',
    lane: 0,
    title: 'Enemigo resistente',
    text: 'Este enemigo aguanta 3 golpes. Mirá su barra de vida y hacé clic varias veces hasta destruirlo.',
  },
];

export default function TutorialScreen({
  levelConfig,
  entities,
  sprites,
  isOrientationBlocked = false,
  onStartGame,
  onExitToMenu,
}) {
  const canvasRef = useRef(null);
  const [step, setStep] = useState(1);
  const [feedback, setFeedback] = useState(null); // { type: 'ok' | 'error', text }

  // Estado de la secuencia guionada (refs: se leen dentro del loop y de los eventos)
  const stepRef = useRef(1);
  const phaseRef = useRef('spawning'); // 'spawning' | 'active' | 'retry' | 'done' | 'summary'
  const timerRef = useRef(SPAWN_DELAY_SEC);

  const goToRetry = useCallback((text) => {
    phaseRef.current = 'retry';
    timerRef.current = RETRY_DELAY_SEC;
    setFeedback({ type: 'error', text });
  }, []);

  const completeStep = useCallback(() => {
    phaseRef.current = 'done';
    timerRef.current = SUCCESS_DELAY_SEC;
    setFeedback({ type: 'ok', text: '¡Bien hecho!' });
  }, []);

  const handleEvent = useCallback(
    (ev) => {
      if (phaseRef.current !== 'active') return;
      const current = stepRef.current;

      if (current === 1) {
        if (ev.type === 'arrived') completeStep();
        else if (ev.type === 'goodClicked') {
          goToRetry('Era un ítem bueno: ¡dejalo pasar sin tocarlo!');
        }
        return;
      }

      // Pasos 2 y 3 (enemigos)
      if (ev.type === 'enemyDestroyed') completeStep();
      else if (ev.type === 'arrived') {
        goToRetry('El enemigo llegó al servidor. ¡Probá de nuevo!');
      }
    },
    [completeStep, goToRetry]
  );

  // El engine llama a la última versión del handler sin recrearse
  const eventHandlerRef = useRef(handleEvent);
  useEffect(() => {
    eventHandlerRef.current = handleEvent;
  }, [handleEvent]);

  // Tutorial siempre con velocidades de nivel 1 (multiplicador 1.0), sea cual sea el nivel elegido
  const engine = useMemo(
    () =>
      createGameEngine({
        levelConfig,
        entities,
        sprites,
        scripted: true,
        onEvent: (ev) => eventHandlerRef.current(ev),
      }),
    [levelConfig, entities, sprites]
  );

  const spawnCurrentStep = useCallback(() => {
    const def = STEPS[stepRef.current - 1];
    if (!def) return;
    engine.spawnScripted(def.entityId, def.lane);
    phaseRef.current = 'active';
    setFeedback(null);
  }, [engine]);

  // Avance de la secuencia (se ejecuta en cada frame del loop)
  const advanceScript = useCallback(
    (dt) => {
      const phase = phaseRef.current;
      if (phase === 'active' || phase === 'summary') return;

      timerRef.current -= dt;
      if (timerRef.current > 0) return;

      if (phase === 'done') {
        const next = stepRef.current + 1;
        stepRef.current = next;
        setStep(next);
        setFeedback(null);
        if (next >= TOTAL_STEPS) {
          engine.reset();
          phaseRef.current = 'summary';
        } else {
          phaseRef.current = 'spawning';
          timerRef.current = SPAWN_DELAY_SEC;
        }
        return;
      }

      // 'spawning' o 'retry'
      spawnCurrentStep();
    },
    [engine, spawnCurrentStep]
  );

  // Reinicio completo del tutorial
  const restartTutorial = useCallback(() => {
    engine.reset();
    stepRef.current = 1;
    phaseRef.current = 'spawning';
    timerRef.current = SPAWN_DELAY_SEC;
    setStep(1);
    setFeedback(null);
  }, [engine]);

  useEffect(() => {
    restartTutorial();
  }, [restartTutorial]);

  const isSummary = step >= TOTAL_STEPS;
  const isLoopPaused = isOrientationBlocked || isSummary;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    engine.render(ctx);
    if (isLoopPaused) return undefined;

    return startGameLoop((dt) => {
      engine.update(dt);
      advanceScript(dt);
      engine.render(ctx);
    });
  }, [engine, isLoopPaused, advanceScript]);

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
      const ctx = canvas.getContext('2d');
      if (ctx) engine.render(ctx);
    },
    [engine, isLoopPaused]
  );

  const currentDef = STEPS[step - 1];
  const lives = levelConfig?.lives ?? 5;

  return (
    <main className="game-screen tutorial-screen">
      <header className="game-hud tutorial-hud">
        <div className="tutorial-hud__title">
          <span className="menu-tag">// TUTORIAL</span>
          <div
            className="tutorial-dots"
            aria-label={`Paso ${step} de ${TOTAL_STEPS}`}
          >
            {Array.from({ length: TOTAL_STEPS }, (_, i) => (
              <span
                key={i}
                className={`tutorial-dot ${i + 1 < step ? 'is-done' : ''} ${
                  i + 1 === step ? 'is-current' : ''
                }`}
              />
            ))}
          </div>
          <span className="tutorial-hud__step">
            Paso {step} / {TOTAL_STEPS}
          </span>
        </div>

        <button
          type="button"
          className="hud-pause-btn"
          onClick={onExitToMenu}
        >
          ✕ Salir
        </button>
      </header>

      <section className="game-stage">
        <div className="game-canvas-wrap">
          <canvas
            ref={canvasRef}
            width={BOARD_LAYOUT.WIDTH}
            height={BOARD_LAYOUT.HEIGHT}
            className="game-canvas"
            onPointerDown={handlePointerDown}
          />

          {!isSummary && currentDef && (
            <div
              className={`tutorial-hint ${
                feedback ? `is-${feedback.type}` : ''
              }`}
              role="status"
              aria-live="polite"
            >
              <span className="tutorial-hint__title">{currentDef.title}</span>
              <p className="tutorial-hint__text">
                {feedback ? feedback.text : currentDef.text}
              </p>
            </div>
          )}

          {isSummary && (
            <div
              className="pause-overlay"
              role="dialog"
              aria-modal="true"
              aria-label="Resumen de reglas"
            >
              <div className="cyber-panel tutorial-summary">
                <span className="menu-tag">// PASO 4 · RESUMEN</span>
                <h2 className="pause-modal__title">REGLAS DEL JUEGO</h2>
                <ul className="tutorial-summary__list">
                  <li>
                    <strong>Ítems buenos:</strong> dejalos llegar al servidor
                    para llenar la barra de meta y sumar puntos.
                  </li>
                  <li>
                    <strong>Enemigos:</strong> destruilos con clic o toque antes
                    de que lleguen. Los resistentes necesitan varios golpes.
                  </li>
                  <li>
                    <strong>Vidas:</strong> tenés {lives}. Cada enemigo que
                    impacta un servidor te quita 1 vida y resta puntos.
                  </li>
                  <li>
                    <strong>Penalización:</strong> si rompés un ítem bueno, la
                    meta retrocede 1 archivo.
                  </li>
                </ul>
                <div className="pause-modal__actions">
                  <button
                    type="button"
                    className="cyber-btn cyber-btn--primary"
                    onClick={onStartGame}
                  >
                    ¡A jugar!
                  </button>
                  <button
                    type="button"
                    className="cyber-btn cyber-btn--secondary"
                    onClick={restartTutorial}
                  >
                    Repetir tutorial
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
