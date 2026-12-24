import { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import {
  ControlsModal,
  GameOverModal,
  LeaderboardModal,
  PauseModal,
  StageSelectModal,
  TitleOverlay,
  VictoryModal,
} from './components/Modals';
import { soundEngine } from './game/audio';
import { PrimusGameEngine } from './game/engine';
import { RAW_LEVELS } from './game/levels';
import { primusService } from './services/primusService';
import type {
  GameScreen,
  GrandMasterReceipt,
  HudSnapshot,
  LeaderboardEntry,
  PrimusMode,
  PrimusRunReceipt,
  StageProgress,
  WorldCrest,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'TITLE',
  levelId: 1,
  worldId: 1,
  worldName: 'Emerald Sky-Islands',
  levelName: 'Emerald Ruins',
  hp: 5,
  maxHp: 5,
  stamina: 100,
  maxStamina: 100,
  coins: 0,
  coinTarget: 100,
  starsCollected: 0,
  score: 0,
  elapsedMs: 0,
  damageTaken: 0,
  enemiesDefeated: 0,
  switchesActivated: 0,
  switchesRequired: 0,
  dashReady: true,
  slashReady: true,
  gliding: false,
  boss: null,
  toastMessage: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PrimusGameEngine | null>(null);

  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [primusMode, setPrimusMode] = useState<PrimusMode>(() => primusService.getMode());
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showControls, setShowControls] = useState(false);

  const [progress, setProgress] = useState<StageProgress[]>(() => primusService.loadProgress());
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() =>
    primusService.loadLeaderboard()
  );
  const [worldCrests, setWorldCrests] = useState<WorldCrest[]>(() => primusService.loadWorldCrests());
  const [grandMasterReceipt, setGrandMasterReceipt] = useState<GrandMasterReceipt | null>(() =>
    primusService.getGrandMasterReceipt()
  );
  const [unlockAllPreview, setUnlockAllPreview] = useState<boolean>(() =>
    primusService.isUnlockAllPreview()
  );
  const [playerName, setPlayerName] = useState<string>(() => primusService.getPlayerName());
  const [lastReceipt, setLastReceipt] = useState<PrimusRunReceipt | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const engine = new PrimusGameEngine(mount, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
        setScreen(snapshot.screen);
      },
      onStageClear: (receipt) => {
        setLastReceipt(receipt);
        setProgress(primusService.loadProgress());
        setLeaderboard(primusService.loadLeaderboard());
        setWorldCrests(primusService.loadWorldCrests());
        setGrandMasterReceipt(primusService.getGrandMasterReceipt());
        setScreen('VICTORY');
      },
      onGameOver: () => {
        setScreen('GAME_OVER');
      },
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const refreshMeta = () => {
    setProgress(primusService.loadProgress());
    setLeaderboard(primusService.loadLeaderboard());
    setWorldCrests(primusService.loadWorldCrests());
    setGrandMasterReceipt(primusService.getGrandMasterReceipt());
  };

  const handleToggleMute = () => {
    const next = soundEngine.toggleMute();
    setMuted(next);
  };

  const handleTogglePrimusMode = () => {
    const next: PrimusMode = primusMode === 'SANDBOX' ? 'LIVE_ZKTLS' : 'SANDBOX';
    primusService.setMode(next);
    setPrimusMode(next);
  };

  const handleToggleUnlockAll = () => {
    const next = !unlockAllPreview;
    primusService.setUnlockAllPreview(next);
    setUnlockAllPreview(next);
  };

  const handleStartAdventure = () => {
    const latestUnlocked = progress.filter((p) => p.unlocked).slice(-1)[0]?.stageId || 1;
    engineRef.current?.startLevel(latestUnlocked);
  };

  const handleSelectStage = (stageId: number) => {
    setShowLeaderboard(false);
    setShowControls(false);
    engineRef.current?.startLevel(stageId);
  };

  const handleOpenStages = () => {
    refreshMeta();
    setShowLeaderboard(false);
    setShowControls(false);
    engineRef.current?.setScreen('STAGE_SELECT');
  };

  const handleSaveName = (name: string) => {
    primusService.setPlayerName(name);
    setPlayerName(primusService.getPlayerName());
  };

  const handlePause = () => {
    if (screen === 'PLAYING') {
      engineRef.current?.setScreen('PAUSED');
    } else if (screen === 'PAUSED') {
      engineRef.current?.setScreen('PLAYING');
    }
  };

  const hasNextStage = Boolean(lastReceipt && lastReceipt.stageId < RAW_LEVELS.length);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#1f70c4]">
      {/* Live Full-Viewport 3D WebGL (Three.js) Mount */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="Primus Skybound 3D Viewport"
      />

      {/* Active Gameplay HUD (matches reference layout) */}
      {(screen === 'PLAYING' || screen === 'PAUSED') && (
        <GameHUD
          hud={hud}
          muted={muted}
          primusMode={primusMode}
          onToggleMute={handleToggleMute}
          onTogglePrimusMode={handleTogglePrimusMode}
          onPause={handlePause}
          onTouchControl={(ctrl, active) => engineRef.current?.setTouchControl(ctrl, active)}
          onTriggerAction={(act) => engineRef.current?.triggerAction(act)}
        />
      )}

      {/* Title Screen floating over the live animated Owl & Companion world */}
      {screen === 'TITLE' && !showLeaderboard && !showControls && (
        <TitleOverlay
          onPlay={handleStartAdventure}
          onOpenStages={handleOpenStages}
          onOpenLeaderboard={() => {
            refreshMeta();
            setShowLeaderboard(true);
          }}
          onOpenControls={() => setShowControls(true)}
          primusMode={primusMode}
          onTogglePrimusMode={handleTogglePrimusMode}
        />
      )}

      {/* 4-World Interactive Sky Map (20 Stages) */}
      {screen === 'STAGE_SELECT' && (
        <StageSelectModal
          progress={progress}
          worldCrests={worldCrests}
          grandMasterReceipt={grandMasterReceipt}
          unlockAllPreview={unlockAllPreview}
          onToggleUnlockAll={handleToggleUnlockAll}
          onSelectStage={handleSelectStage}
          onClose={() => engineRef.current?.setScreen('TITLE')}
        />
      )}

      {/* Verified Leaderboard Modal */}
      {showLeaderboard && (
        <LeaderboardModal
          entries={leaderboard}
          playerName={playerName}
          onSaveName={handleSaveName}
          onClose={() => setShowLeaderboard(false)}
        />
      )}

      {/* Controls & Key Art Guide Modal */}
      {showControls && <ControlsModal onClose={() => setShowControls(false)} />}

      {/* Pause Menu */}
      {screen === 'PAUSED' && (
        <PauseModal
          stageName={`World ${hud.worldId} · ${hud.levelName}`}
          onResume={() => engineRef.current?.setScreen('PLAYING')}
          onRestart={() => engineRef.current?.restartLevel()}
          onStages={handleOpenStages}
          onTitle={() => engineRef.current?.setScreen('TITLE')}
        />
      )}

      {/* Game Over */}
      {screen === 'GAME_OVER' && (
        <GameOverModal
          hud={hud}
          onRestart={() => engineRef.current?.restartLevel()}
          onStages={handleOpenStages}
        />
      )}

      {/* Victory / Stage Clear with Primus Verified Run Proof Receipt */}
      {screen === 'VICTORY' && lastReceipt && (
        <VictoryModal
          receipt={lastReceipt}
          hasNextStage={hasNextStage}
          onNextStage={() => handleSelectStage(lastReceipt.stageId + 1)}
          onReplay={() => handleSelectStage(lastReceipt.stageId)}
          onStages={handleOpenStages}
        />
      )}
    </main>
  );
}
