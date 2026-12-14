import React, {
  useMemo,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { RankingTable } from './RankingScreen.jsx';
import {
  getRanking,
  submitRanking,
  qualifiesForTop10,
} from '../services/api.js';
import {
  getSession,
  saveSessionNick,
  sanitizeNick,
  NICK_MIN_LENGTH,
  NICK_MAX_LENGTH,
} from '../services/playerSession.js';
import { playDefeat, playVictory } from '../services/audio.js';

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
      frames: Array.isArray(def.frames)
        ? def.frames.filter(
            (src) => typeof src === 'string' && src.trim().length > 0
          )
        : [],
      fps: Number(def.fps) > 0 ? Number(def.fps) : 3,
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
  onSessionChange,
  onRetry,
  onExitToMenu,
}) {
  const isVictory = status === 'victory';
  const starsCount = levelConfig?.stars ?? (Number(levelId) || 1);
  const starsDisplay = '⭐'.repeat(starsCount);
  const formattedScore = String(Math.max(0, score)).padStart(6, '0');
  const levelName = levelConfig?.name || `Nivel ${levelId}`;

  // --- Tarjeta educativa ---
  const tips = useMemo(() => extractTips(entities), [entities]);
  const [currentTip, setCurrentTip] = useState(() =>
    pickRandomTip(tips, readLastTipId())
  );
  const [tipFrameIdx, setTipFrameIdx] = useState(0);
  const [spriteFailed, setSpriteFailed] = useState(false);

  useEffect(() => {
    if (!currentTip && tips.length > 0) {
      setCurrentTip(pickRandomTip(tips, readLastTipId()));
    }
  }, [tips, currentTip]);

  useEffect(() => {
    if (currentTip?.id) {
      writeLastTipId(currentTip.id);
    }
  }, [currentTip]);

  useEffect(() => {
    setTipFrameIdx(0);
    setSpriteFailed(false);

    const frames = currentTip?.frames;
    if (!frames || frames.length <= 1) return undefined;

    const intervalMs = Math.max(100, Math.round(1000 / (currentTip.fps || 3)));
    const timerId = window.setInterval(() => {
      setTipFrameIdx((prev) => (prev + 1) % frames.length);
    }, intervalMs);

    return () => window.clearInterval(timerId);
  }, [currentTip]);

  const tipSpriteSrc =
    currentTip?.frames?.length && !spriteFailed
      ? currentTip.frames[tipFrameIdx % currentTip.frames.length]
      : null;

  const handleNextTip = useCallback(() => {
    setCurrentTip((prev) => pickRandomTip(tips, prev?.id));
  }, [tips]);

  // --- Ranking Top 10 + Regla del Nick ---
  const [rankingItems, setRankingItems] = useState([]);
  const [rankingLoading, setRankingLoading] = useState(true);
  const [rankingError, setRankingError] = useState(null);
  const [rankingNotice, setRankingNotice] = useState('');
  const [needsNick, setNeedsNick] = useState(false);
  const [nickInput, setNickInput] = useState('');
  const [nickError, setNickError] = useState('');
  const [submittingNick, setSubmittingNick] = useState(false);
  const [activePlayerId, setActivePlayerId] = useState(
    () => getSession()?.playerId || null
  );

  const autoSubmittedRef = useRef(false);
  const endSoundPlayedRef = useRef(false);
  const onSessionChangeRef = useRef(onSessionChange);
  useEffect(() => {
    onSessionChangeRef.current = onSessionChange;
  }, [onSessionChange]);

  // Reproduce el sonido de fin de partida una sola vez al abrir el modal
  useEffect(() => {
    if (endSoundPlayedRef.current) return;
    endSoundPlayedRef.current = true;
    if (status === 'victory') {
      playVictory();
    } else {
      playDefeat();
    }
  }, [status]);

  useEffect(() => {
    let cancelled = false;

    async function evaluateTop10() {
      setRankingLoading(true);
      setRankingError(null);

      try {
        const currentTop = await getRanking(levelId);
        if (cancelled) return;

        const session = getSession();
        if (onSessionChangeRef.current) {
          onSessionChangeRef.current(session);
        }

        const normalizedScore = Math.floor(Number(score) || 0);
        if (normalizedScore <= 0) {
          setActivePlayerId(session?.playerId || null);
          setNeedsNick(false);
          setRankingItems(currentTop);
          setRankingNotice('Sumá al menos 1 punto para ingresar al Top 10');
          return;
        }

        if (session) {
          setActivePlayerId(session.playerId);
          const existing = currentTop.find(
            (item) => item.playerId === session.playerId
          );

          if (qualifiesForTop10(score, currentTop, session.playerId)) {
            if (!autoSubmittedRef.current) {
              autoSubmittedRef.current = true;
              const res = await submitRanking({
                level: levelId,
                playerId: session.playerId,
                nick: session.nick,
                score,
                result: status,
              });
              if (cancelled) return;
              if (onSessionChangeRef.current) {
                onSessionChangeRef.current(getSession());
              }
              setRankingItems(res.items);
              setRankingNotice(
                existing
                  ? `¡Nuevo récord personal registrado como ${session.nick}!`
                  : `¡Entraste al Top 10 como ${session.nick}!`
              );
            } else {
              const refreshed = await getRanking(levelId);
              if (!cancelled) setRankingItems(refreshed);
            }
          } else {
            setRankingItems(currentTop);
            if (existing) {
              const bestFmt = String(existing.score).padStart(6, '0');
              setRankingNotice(
                `Tu mejor marca en este nivel (${bestFmt}) sigue en el Top 10.`
              );
            } else {
              setRankingNotice('Puntaje fuera del Top 10 de este nivel.');
            }
          }
        } else {
          // No hay sesión vigente: pedir nick solo si califica al Top 10
          setActivePlayerId(null);
          setRankingItems(currentTop);
          if (qualifiesForTop10(score, currentTop, null)) {
            setNeedsNick(true);
            setRankingNotice(
              '¡Entraste al Top 10! Ingresá tu nick para guardar tu puntaje.'
            );
          } else {
            setNeedsNick(false);
            setRankingNotice('Puntaje fuera del Top 10 de este nivel.');
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error('[GameOverModal] Error con el ranking:', err);
          setRankingError(
            err.message || 'No se pudo sincronizar el ranking del nivel.'
          );
        }
      } finally {
        if (!cancelled) {
          setRankingLoading(false);
        }
      }
    }

    evaluateTop10();
    return () => {
      cancelled = true;
    };
  }, [levelId, score, status]);

  const handleNickSubmit = async (e) => {
    e.preventDefault();
    if (Math.floor(Number(score) || 0) <= 0) {
      setNeedsNick(false);
      setRankingNotice('Sumá al menos 1 punto para ingresar al Top 10');
      return;
    }
    const cleaned = sanitizeNick(nickInput);
    if (cleaned.length < NICK_MIN_LENGTH) {
      setNickError(`Ingresá al menos ${NICK_MIN_LENGTH} caracteres.`);
      return;
    }

    setSubmittingNick(true);
    setNickError('');
    setRankingError(null);

    try {
      const newSession = saveSessionNick(cleaned);
      setActivePlayerId(newSession.playerId);
      if (onSessionChangeRef.current) {
        onSessionChangeRef.current(newSession);
      }

      const res = await submitRanking({
        level: levelId,
        playerId: newSession.playerId,
        nick: newSession.nick,
        score,
        result: status,
      });

      setRankingItems(res.items);
      setNeedsNick(false);
      setRankingNotice(
        `¡Puntaje registrado en el Top 10 como ${newSession.nick}!`
      );
    } catch (err) {
      console.error('[GameOverModal] Error guardando nick/puntaje:', err);
      setNickError(err.message || 'No se pudo guardar el puntaje.');
    } finally {
      setSubmittingNick(false);
    }
  };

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

        {/* Cuerpo en 2 columnas en horizontal: Tarjeta Educativa + Top 10 */}
        <div className="gameover-grid">
          {currentTip && (
            <article
              className="tip-card"
              style={{ '--tip-accent': currentTip.accentColor }}
              aria-live="polite"
            >
              <div className="tip-card__top">
                <div className="tip-card__identity">
                  {tipSpriteSrc && (
                    <div className="tip-card__sprite-box" aria-hidden="true">
                      <img
                        src={tipSpriteSrc}
                        alt=""
                        className="tip-card__sprite"
                        onError={() => setSpriteFailed(true)}
                      />
                    </div>
                  )}
                  <div className="tip-card__heading">
                    <span className="tip-card__badge">🛡️ CIBERSEGURIDAD</span>
                    <h3 className="tip-card__title">{currentTip.title}</h3>
                  </div>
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

              <div className="tip-card__body tip-card__body--stacked">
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

          {/* Panel Top 10 del nivel */}
          <div className="gameover-ranking-card">
            <div className="gameover-ranking-card__top">
              <span className="tip-card__badge">
                🏅 TOP 10 · NIVEL {levelId} {starsDisplay}
              </span>
            </div>

            {rankingNotice && !rankingError && (
              <p
                className={`gameover-ranking-notice ${
                  needsNick ? 'is-highlight' : ''
                }`}
              >
                {rankingNotice}
              </p>
            )}

            {needsNick && (
              <form className="gameover-nick-form" onSubmit={handleNickSubmit}>
                <input
                  type="text"
                  className="cyber-input gameover-nick-input"
                  value={nickInput}
                  onChange={(e) => {
                    setNickInput(e.target.value);
                    if (nickError) setNickError('');
                  }}
                  maxLength={NICK_MAX_LENGTH}
                  placeholder="Ingresá tu nick..."
                  aria-label="Nick para el Top 10"
                  disabled={submittingNick}
                  autoFocus
                />
                <button
                  type="submit"
                  className="cyber-btn cyber-btn--primary gameover-nick-submit"
                  disabled={submittingNick}
                >
                  {submittingNick ? 'Guardando...' : 'Guardar'}
                </button>
                {nickError && (
                  <span className="gameover-nick-error" role="alert">
                    {nickError}
                  </span>
                )}
              </form>
            )}

            {rankingLoading ? (
              <div className="ranking-feedback">Actualizando Top 10...</div>
            ) : rankingError ? (
              <div className="ranking-feedback is-error">{rankingError}</div>
            ) : (
              <RankingTable
                items={rankingItems}
                highlightPlayerId={activePlayerId}
                compact
                emptyMessage="Sin registros todavía en este nivel."
              />
            )}
          </div>
        </div>

        {/* Acciones principales */}
        <footer className="gameover-actions">
          <button
            type="button"
            className="cyber-btn cyber-btn--primary"
            onClick={onRetry}
          >
            Volver a jugar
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
