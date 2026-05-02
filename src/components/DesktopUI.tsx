import React, { useState } from 'react';
import { GameCanvas } from './GameCanvas';
import { GameEngine } from '../game/GameEngine';

export function DesktopUI() {
  const [engine, setEngine] = useState<GameEngine | null>(null);

  return (
    <div className="w-full min-h-screen bg-[#09090b] flex flex-col font-sans text-slate-300">
      
      {/* Header */}
      <header className="h-16 border-b border-white/10 bg-[#121212] flex items-center justify-between px-8 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-red-600 to-orange-500 shadow-[0_0_15px_rgba(220,38,38,0.5)] border-2 border-red-400 flex items-center justify-center">
             <div className="w-2 h-2 bg-white/40 rounded-full mt-[-8px] ml-[-8px]"></div>
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight leading-none">BOUNCE LEGACY</h1>
            <p className="text-[10px] uppercase tracking-widest text-orange-500 font-semibold mt-1">PC Edition</p>
          </div>
        </div>

        <div className="flex items-center gap-6">
           <div className="text-xs text-slate-400 font-mono flex gap-4">
              <span>[WASD] Move & Jump</span>
              <span>[SPACE] Jump Action</span>
              <span>[SHIFT] Cycle Forms</span>
           </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full flex items-center justify-center p-8 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-[#09090b]">
        
        {/* The Game Container: Designed to hold the 16:9 1280x720 canvas beautifully */}
        <div className="w-full max-w-6xl aspect-video bg-black rounded-lg shadow-2xl border border-white/10 overflow-hidden relative">
          <GameCanvas onEngineReady={setEngine} />
        </div>

      </main>

    </div>
  );
}
