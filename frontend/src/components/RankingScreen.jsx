import React, { useState, useEffect, useCallback } from 'react';
import { getRanking } from '../services/api.js';
import {
  isMuted,
  subscribeMuteChange,
  toggleMute,
} from '../services/audio.js';

const TABS = [
  { level: '1', stars: '⭐', label: 'Nivel 1' },
  { level: '2', stars: '⭐⭐', label: 'Nivel 2' },
  { level: '3', stars: '⭐⭐⭐', label: 'Nivel 3' },
];

/**
 * Tabla Top 10 reutilizable tanto en RankingScreen como en GameOverModal.
 * Columnas: Posición, Nick, Ícono de resultado (🏆 o 💀), Puntaje.
 */
export function RankingTable({
  items = [],
  highlightPlayerId = null,
  compact = false,
  emptyMessage = 'Aún no hay puntajes registrados en este nivel.',
}) {
  if (!items.length) {
    return <p className="ranking-empty">{emptyMessage}</p>;
  }

  return (
    <div className={`ranking-table-wrap ${compact ? 'is-compact' : ''}`}>
      <table className="ranking-table" aria-label="Tabla Top 10">
        <thead>
          <tr>
            <th scope="col" className="col-pos">
              #
            </th>
            <th scope="col" className="col-nick">
              NICK
            </th>
            <th scope="col" className="col-result" title="Resultado">
              ESTADO
            </th>
            <th scope="col" className="col-score">
              PUNTAJE
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((entry, idx) => {
            const pos = idx + 1;
            const isCurrentPlayer =
              Boolean(highlightPlayerId) &&
              entry.playerId === highlightPlayerId;
            const isVictory = entry.result === 'victory';
            const formattedScore = String(
              Math.max(0, Number(entry.score) || 0)
            ).padStart(6, '0');

            return (
              <tr
                key={entry.playerId || `${entry.nick}-${pos}`}
                className={`${isCurrentPlayer ? 'is-me' : ''} ${
                  pos <= 3 ? `is-top-${pos}` : ''
                }`.trim()}
              >
                <td className="col-pos">#{pos}</td>
                <td className="col-nick">
                  <span className="ranking-nick-text">{entry.nick}</span>
                  {isCurrentPlayer && (
                    <span className="ranking-you-pill">TÚ</span>
                  )}
                </td>
                <td
                  className="col-result"
                  aria-label={isVictory ? 'Victoria' : 'Derrota'}
                  title={isVictory ? 'Victoria' : 'Derrota'}
                >
                  {isVictory ? '🏆' : '💀'}
                </td>
                <td className="col-score">{formattedScore}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function RankingScreen({
  levels = {},
  initialLevel = '1',
  currentPlayerId = null,
  onExitToMenu,
}) {
  const [activeTab, setActiveTab] = useState(String(initialLevel || '1'));
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [muted, setMutedState] = useState(isMuted);

  useEffect(() => subscribeMuteChange(setMutedState), []);

  const loadLevelRanking = useCallback(async (lvl) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getRanking(lvl);
      setItems(data);
    } catch (err) {
      console.error('[RankingScreen] Error cargando ranking:', err);
      setError(err.message || 'No se pudo cargar el ranking.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    getRanking(activeTab)
      .then((data) => {
        if (!cancelled) {
          setItems(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('[RankingScreen] Error cargando ranking:', err);
          setError(err.message || 'No se pudo cargar el ranking.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  const currentLevelName = levels?.[activeTab]?.name || '';

  return (
    <main className="cyber-screen ranking-screen">
      <div className="cyber-bg-grid" aria-hidden="true" />

      <section className="cyber-panel ranking-panel">
        <header className="ranking-header">
          <div>
            <span className="menu-tag">// HALL OF FAME</span>
            <h1 className="ranking-title">RANKING TOP 10</h1>
          </div>
          <div className="ranking-header__actions">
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
              className="cyber-btn cyber-btn--secondary ranking-back-btn"
              onClick={onExitToMenu}
            >
              ← Menú
            </button>
          </div>
        </header>

        {/* Pestañas: ⭐ Nivel 1 | ⭐⭐ Nivel 2 | ⭐⭐⭐ Nivel 3 */}
        <div className="ranking-tabs" role="tablist" aria-label="Niveles del ranking">
          {TABS.map((tab) => {
            const isSelected = activeTab === tab.level;
            return (
              <button
                key={tab.level}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`ranking-tab ${isSelected ? 'is-active' : ''}`}
                onClick={() => setActiveTab(tab.level)}
              >
                <span className="ranking-tab__stars">{tab.stars}</span>
                <span className="ranking-tab__label">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {currentLevelName && (
          <div className="ranking-level-subtitle">
            Operación: <strong>{currentLevelName}</strong> ·{' '}
            <span className="ranking-legend">🏆 Victoria · 💀 Derrota</span>
          </div>
        )}

        <div className="ranking-body" role="tabpanel">
          {loading && (
            <div className="ranking-feedback">Cargando Top 10...</div>
          )}

          {!loading && error && (
            <div className="ranking-feedback is-error">
              <p>{error}</p>
              <button
                type="button"
                className="cyber-btn cyber-btn--primary"
                onClick={() => loadLevelRanking(activeTab)}
              >
                Reintentar
              </button>
            </div>
          )}

          {!loading && !error && (
            <RankingTable
              items={items}
              highlightPlayerId={currentPlayerId}
              emptyMessage="Aún no hay registros en este nivel. ¡Jugá una partida para inaugurar el Top 10!"
            />
          )}
        </div>
      </section>
    </main>
  );
}
