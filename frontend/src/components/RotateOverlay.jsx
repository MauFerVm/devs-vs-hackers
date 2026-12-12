import React from 'react';

/**
 * Capa 100% opaca obligatoria cuando el dispositivo está en vertical
 * (window.innerHeight > window.innerWidth).
 * Oculta por completo el tablero para evitar pausas tramposas.
 */
export default function RotateOverlay({ isVisible }) {
  if (!isVisible) return null;

  return (
    <div
      className="rotate-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Girá tu dispositivo a horizontal"
    >
      <div className="rotate-overlay__content">
        <div className="rotate-overlay__icon" aria-hidden="true">
          <svg
            width="76"
            height="76"
            viewBox="0 0 76 76"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Dispositivo rotando a horizontal */}
            <rect
              x="14"
              y="24"
              width="48"
              height="28"
              rx="5"
              stroke="#22D3EE"
              strokeWidth="3"
              fill="#0C1124"
            />
            <circle cx="55" cy="38" r="2.2" fill="#FF1F8E" />
            <line
              x1="20"
              y1="31"
              x2="20"
              y2="45"
              stroke="#38BDF8"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M27 14C34.5 9.5 44 10 51 15.5"
              stroke="#FF1F8E"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M47 10.5L52 16L45.5 17.5"
              stroke="#FF1F8E"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <span className="rotate-overlay__tag">// ORIENTACIÓN BLOQUEADA</span>
        <h2 className="rotate-overlay__title">MODO HORIZONTAL REQUERIDO</h2>
        <p className="rotate-overlay__text">
          Girá tu dispositivo a posición <strong>horizontal (landscape)</strong> para
          defender los servidores y continuar la partida.
        </p>
      </div>
    </div>
  );
}
