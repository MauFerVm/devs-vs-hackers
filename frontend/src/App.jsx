import React, { useState, useCallback, useEffect } from 'react';
import LoadingScreen from './components/LoadingScreen';
import MenuScreen from './components/MenuScreen';
import GameScreen from './components/GameScreen';
import RotateOverlay from './components/RotateOverlay';

function checkIsPortrait() {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth;
}

export default function App() {
  const [screen, setScreen] = useState('LOADING');
  const [selectedLevel, setSelectedLevel] = useState('1');
  const [isPortrait, setIsPortrait] = useState(checkIsPortrait);
  const [assets, setAssets] = useState({
    levels: {},
    entities: {},
    sprites: {},
  });

  useEffect(() => {
    const updateOrientation = () => {
      setIsPortrait(checkIsPortrait());
    };

    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    };
  }, []);

  const handleLoadingComplete = useCallback((loadedAssets) => {
    setAssets(loadedAssets);
    setScreen('MENU');
  }, []);

  const currentLevel = assets.levels?.[selectedLevel];

  return (
    <>
      <RotateOverlay isVisible={isPortrait} />

      {screen === 'LOADING' && (
        <LoadingScreen onComplete={handleLoadingComplete} />
      )}

      {screen === 'MENU' && (
        <MenuScreen
          levels={assets.levels}
          selectedLevel={selectedLevel}
          onSelectLevel={setSelectedLevel}
          onPlay={() => setScreen('PLAYING')}
          onTutorial={() => setScreen('TUTORIAL')}
          onRanking={() => setScreen('RANKING')}
        />
      )}

      {screen === 'PLAYING' && (
        <GameScreen
          levelId={selectedLevel}
          levelConfig={currentLevel}
          entities={assets.entities}
          sprites={assets.sprites}
          isOrientationBlocked={isPortrait}
          onExitToMenu={() => setScreen('MENU')}
        />
      )}

      {(screen === 'TUTORIAL' || screen === 'RANKING') && (
        <main className="cyber-screen placeholder-screen">
          <div className="cyber-bg-grid" aria-hidden="true" />
          <section className="cyber-panel placeholder-panel">
            <span className="menu-tag">// ESTADO: {screen}</span>
            <h2 className="placeholder-title">
              {screen === 'TUTORIAL' && 'Tutorial Interactivo'}
              {screen === 'RANKING' && 'Ranking Top 10'}
            </h2>
            <p className="placeholder-desc">
              {screen === 'TUTORIAL' &&
                'Secuencia guionada en Canvas programada para el Paso 2A.'}
              {screen === 'RANKING' &&
                'Tabla Top 10 por nivel programada para el Paso 2C.'}
            </p>
            <button
              type="button"
              className="cyber-btn cyber-btn--secondary"
              onClick={() => setScreen('MENU')}
            >
              ← Volver al Menú
            </button>
          </section>
        </main>
      )}
    </>
  );
}
