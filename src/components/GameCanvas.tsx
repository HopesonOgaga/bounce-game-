import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from '../game/GameEngine';
import { GAME_WIDTH, GAME_HEIGHT } from '../game/constants';
import { GameState, BallForm } from '../game/types';

interface Props {
  onEngineReady: (engine: GameEngine) => void;
}

export function GameCanvas({ onEngineReady }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [overlayData, setOverlayData] = useState({ score: 0, lives: 3, rings: 0, levelName: '', form: BallForm.NORMAL });
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);

  useEffect(() => {
    if (!canvasRef.current) return;

    const engine = new GameEngine(canvasRef.current);
    engine.onOverlayUpdate = setOverlayData;
    engine.onGameStateChange = setGameState;
    
    engineRef.current = engine;
    onEngineReady(engine);

    engine.start();

    // Keyboard controls for testing on desktop
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') engine.handleInput('left', true);
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') engine.handleInput('right', true);
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') engine.handleInput('up', true);
      if (e.key === 'Enter' || e.key === ' ') engine.handleInput('ok', true);
      if (e.key === 'Shift') engine.handleInput('action', true);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') engine.handleInput('left', false);
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') engine.handleInput('right', false);
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') engine.handleInput('up', false);
      if (e.key === 'Enter' || e.key === ' ') engine.handleInput('ok', false);
      if (e.key === 'Shift') engine.handleInput('action', false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      engine.stop();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const getFormName = (form: BallForm) => {
    if (form === BallForm.HEAVY) return 'STONE';
    if (form === BallForm.LIGHT) return 'AIR';
    return 'STANDARD';
  };

  const getFormColor = (form: BallForm) => {
    if (form === BallForm.HEAVY) return 'text-slate-400';
    if (form === BallForm.LIGHT) return 'text-cyan-200';
    return 'text-red-500';
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-black">
      <canvas
        ref={canvasRef}
        width={GAME_WIDTH}
        height={GAME_HEIGHT}
        className="w-full h-full object-contain block bg-green-900 shadow-inner"
        style={{ imageRendering: 'auto' }}
      />
      
      {/* HUD for PC */}
      {gameState === GameState.PLAYING && (
        <div className="absolute top-0 left-0 w-full p-4 flex items-start justify-between text-white font-mono pointer-events-none drop-shadow-md">
          {/* Top Left: Lives & HP */}
          <div className="flex flex-col gap-2">
            <div className="flex gap-2 items-center">
              <span className="text-sm font-bold text-slate-300 mr-2">LIVES:</span>
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className={`w-4 h-4 rounded-full ${i < overlayData.lives ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]' : 'bg-slate-700'}`}></div>
              ))}
            </div>
            <div className="text-2xl font-bold bg-black/40 px-3 py-1 rounded backdrop-blur-sm border border-white/10 mt-2">
              {overlayData.score.toString().padStart(6, '0')}
            </div>
          </div>
          
          {/* Top Center: Level Info */}
          <div className="text-center bg-black/40 px-6 py-2 rounded-full backdrop-blur-sm border border-white/10 shadow-lg">
             <div className="text-sm tracking-widest text-slate-300 uppercase">{overlayData.levelName}</div>
          </div>

          {/* Top Right: Forma & Collectibles */}
          <div className="flex flex-col items-end gap-3">
            <div className="bg-black/40 px-4 py-2 rounded backdrop-blur-sm border border-white/10 flex items-center gap-3">
              <span className="text-sm text-slate-300 font-bold tracking-wide">ORBS:</span>
              <span className="text-2xl text-yellow-400 font-bold shadow-[0_0_10px_rgba(250,204,21,0.2)]">
                 {overlayData.rings}
              </span>
            </div>
            <div className={`bg-black/40 px-4 py-2 rounded backdrop-blur-sm border border-white/10 font-bold flex gap-2 items-center ${getFormColor(overlayData.form)}`}>
               <div className="w-3 h-3 bg-current rounded-full" />
               {getFormName(overlayData.form)} FORM
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
