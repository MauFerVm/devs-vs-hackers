import React, { useState, useCallback } from 'react';
import LoadingScreen from './components/LoadingScreen';
import MenuScreen from './components/MenuScreen';

export default function App() {
  const [screen, setScreen] = useState('LOADING');
  const [selectedLevel, setSelectedLevel] = useState('1');
  const [assets, setAssets] = useState({
    levels: {},
    entities: {},
    sprites: {},
  });

  const handleLoadingComplete = useCallback((loadedAssets) => {
    setAssets(loadedAssets);
    setScreen('MENU');
  }, []);

  if (screen === 'LOADING') {
    return <LoadingScreen onComplete={handleLoadingComplete} />;
  }

  if (screen === 'MENU') {
    return (
      <MenuScreen
        levels={assets.levels}
        selectedLevel={selectedLevel}
        onSelectLevel={setSelectedLevel}
        onPlay={() => setScreen('PLAYING')}
        onTutorial={() => setScreen('TUTORIAL')}
        onRanking={() => setScreen('RANKING')}
      />
    );
  }

  // Pantallas placeholder para navegación limpia hasta los siguientes pasos del plan
  const currentLevel = assets.levels?.[selectedLevel];
  return (
    <main className="cyber-screen placeholder-screen">
      <div className="cyber-bg-grid" aria-hidden="true" />
      <section className="cyber-panel placeholder-panel">
        <span className="menu-tag">// ESTADO: {screen}</span>
        <h2 className="placeholder-title">
          {screen === 'PLAYING' &&
            `Nivel ${selectedLevel} ${'⭐'.repeat(Number(selectedLevel))} — ${currentLevel?.name || ''}`}
          {screen === 'TUTORIAL' && 'Tutorial Interactivo'}
          {screen === 'RANKING' && 'Ranking Top 10'}
        </h2>
        <p className="placeholder-desc">
          {screen === 'PLAYING' &&
            `Meta configurada: ${currentLevel?.goalGoodItems ?? 10} archivos buenos · ${currentLevel?.lives ?? 5} vidas. (Tablero Canvas en Paso 1B)`}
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
  );
}
