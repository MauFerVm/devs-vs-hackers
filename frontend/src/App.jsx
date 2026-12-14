import React, { useState, useCallback, useEffect } from 'react';
import LoadingScreen from './components/LoadingScreen';
import MenuScreen from './components/MenuScreen';
import GameScreen from './components/GameScreen';
import TutorialScreen from './components/TutorialScreen';
import RankingScreen from './components/RankingScreen';
import RotateOverlay from './components/RotateOverlay';
import { getSession, saveSessionNick } from './services/playerSession.js';
import { isCoarsePointer, tryEnterFullscreen } from './utils/fullscreen.js';

function checkIsPortrait() {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth;
}

export default function App() {
  const [screen, setScreen] = useState('LOADING');
  const [selectedLevel, setSelectedLevel] = useState('1');
  const [isPortrait, setIsPortrait] = useState(checkIsPortrait);
  const [playerSession, setPlayerSession] = useState(() => getSession());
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
    setPlayerSession(getSession());
    setScreen('MENU');
  }, []);

  const handleReturnToMenu = useCallback(() => {
    setPlayerSession(getSession());
    setScreen('MENU');
  }, []);

  const handleSaveNick = useCallback((newNick) => {
    const updated = saveSessionNick(newNick);
    setPlayerSession(updated);
  }, []);

  const handleStartGame = useCallback(() => {
    if (isCoarsePointer()) {
      tryEnterFullscreen();
    }
    setScreen('PLAYING');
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
          onPlay={handleStartGame}
          onTutorial={() => setScreen('TUTORIAL')}
          onRanking={() => setScreen('RANKING')}
          activeNick={playerSession?.nick || null}
          onSaveNick={handleSaveNick}
        />
      )}

      {screen === 'PLAYING' && (
        <GameScreen
          levelId={selectedLevel}
          levelConfig={currentLevel}
          entities={assets.entities}
          sprites={assets.sprites}
          isOrientationBlocked={isPortrait}
          onSessionChange={setPlayerSession}
          onExitToMenu={handleReturnToMenu}
        />
      )}

      {screen === 'TUTORIAL' && (
        <TutorialScreen
          levelConfig={assets.levels?.['1']}
          entities={assets.entities}
          sprites={assets.sprites}
          isOrientationBlocked={isPortrait}
          onStartGame={handleStartGame}
          onExitToMenu={handleReturnToMenu}
        />
      )}

      {screen === 'RANKING' && (
        <RankingScreen
          levels={assets.levels}
          initialLevel={selectedLevel}
          currentPlayerId={playerSession?.playerId || null}
          onExitToMenu={handleReturnToMenu}
        />
      )}
    </>
  );
}
