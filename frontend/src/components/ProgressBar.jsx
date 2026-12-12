import React from 'react';

/**
 * Barra de progreso reutilizable para:
 * - LOADING: porcentaje 0..100 con texto debajo ("Loading... XX%")
 * - PLAYING (HUD): progreso hacia la meta (recibidos / meta)
 */
export default function ProgressBar({
  value = 0,
  max = 100,
  variant = 'loading',
  bottomLabel = null,
  inlineLabel = null,
  className = '',
}) {
  const safeMax = max > 0 ? max : 1;
  const clampedValue = Math.max(0, Math.min(safeMax, value));
  const percent = Math.round((clampedValue / safeMax) * 100);

  return (
    <div className={`cyber-progress cyber-progress--${variant} ${className}`.trim()}>
      <div
        className="cyber-progress__track"
        role="progressbar"
        aria-valuenow={clampedValue}
        aria-valuemin={0}
        aria-valuemax={safeMax}
      >
        <div
          className="cyber-progress__fill"
          style={{ width: `${percent}%` }}
        />
        {inlineLabel && (
          <span className="cyber-progress__inline-label">{inlineLabel}</span>
        )}
      </div>
      {bottomLabel && (
        <div className="cyber-progress__bottom-label">{bottomLabel}</div>
      )}
    </div>
  );
}
