import { useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronRight,
  Copy,
  Crown,
  Download,
  Eye,
  Lock,
  Map as MapIcon,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  X,
  HelpCircle,
} from 'lucide-react';
import { RAW_LEVELS, WORLD_INFO, WORLD_LEVELS } from '../game/levels';
import type {
  GrandMasterReceipt,
  HudSnapshot,
  LeaderboardEntry,
  PrimusMode,
  PrimusRunReceipt,
  StageProgress,
  WorldCrest,
  WorldId,
} from '../game/types';

function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function TitleOverlay({
  onPlay,
  onOpenStages,
  onOpenLeaderboard,
  onOpenControls,
  primusMode,
  onTogglePrimusMode,
}: {
  onPlay: () => void;
  onOpenStages: () => void;
  onOpenLeaderboard: () => void;
  onOpenControls: () => void;
  primusMode: PrimusMode;
  onTogglePrimusMode: () => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between px-4 py-6 sm:py-8">
      {/* Upper Sky Container: Mode Selector + Hero Title leaving center open for the 3D Owl Hero */}
      <div className="flex w-full max-w-6xl flex-col items-center">
        <div className="flex w-full justify-end">
          <button
            type="button"
            onClick={onTogglePrimusMode}
            className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/45 bg-[#193b61]/75 px-3.5 py-1.5 text-xs font-semibold text-[#fff7e0] transition hover:bg-[#193b61]/95 cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#ffd966]" />
            <span>{primusMode === 'SANDBOX' ? 'Sandbox Verification' : 'Live Primus zkTLS'}</span>
          </button>
        </div>

        <div className="mt-1 flex flex-col items-center text-center sm:mt-2">
          <h1 className="font-display title-text-shadow text-5xl font-extrabold tracking-tight text-[#fff5d1] sm:text-7xl md:text-[74px] leading-[1.04]">
            Primus Skybound
          </h1>
          <p className="hud-text-shadow mt-2 max-w-md text-sm font-semibold text-[#eaf6ff] sm:text-base">
            Soar across sunlit ruins, awaken ancient obelisks, and reclaim the Sacred Tree Citadel.
          </p>
        </div>
      </div>

      {/* Bottom Interactive Actions */}
      <div className="pointer-events-auto flex flex-col items-center gap-3 pb-2">
        <button
          type="button"
          onClick={onPlay}
          className="flex items-center gap-2.5 rounded-full border-[3px] border-[#fff0b3] bg-gradient-to-b from-[#ffca45] via-[#f08b1f] to-[#bd5508] px-10 py-3.5 text-lg font-extrabold text-white shadow-[0_8px_24px_rgba(74,32,4,0.45),0_0_28px_rgba(255,204,77,0.55)] transition hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
        >
          <Play className="h-5 w-5 fill-white" />
          <span>Play Adventure</span>
        </button>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onOpenStages}
            className="flex items-center gap-1.5 rounded-full border border-white/45 bg-[#173a5e]/72 px-4 py-2 text-sm font-bold text-[#fff8e6] backdrop-blur-none transition hover:bg-[#1e4b7a]/90 cursor-pointer"
          >
            <MapIcon className="h-4 w-4 text-[#ffd966]" />
            <span>Stage Select</span>
          </button>

          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="flex items-center gap-1.5 rounded-full border border-white/45 bg-[#173a5e]/72 px-4 py-2 text-sm font-bold text-[#fff8e6] backdrop-blur-none transition hover:bg-[#1e4b7a]/90 cursor-pointer"
          >
            <Trophy className="h-4 w-4 text-[#ffd966]" />
            <span>Verified Leaderboard</span>
          </button>

          <button
            type="button"
            onClick={onOpenControls}
            className="flex items-center gap-1.5 rounded-full border border-white/45 bg-[#173a5e]/72 px-4 py-2 text-sm font-bold text-[#fff8e6] backdrop-blur-none transition hover:bg-[#1e4b7a]/90 cursor-pointer"
          >
            <HelpCircle className="h-4 w-4 text-[#8ae6ff]" />
            <span>Controls</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function downloadJsonFile(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function StageSelectModal({
  progress,
  worldCrests,
  grandMasterReceipt,
  unlockAllPreview,
  onToggleUnlockAll,
  onSelectStage,
  onClose,
}: {
  progress: StageProgress[];
  worldCrests: WorldCrest[];
  grandMasterReceipt: GrandMasterReceipt | null;
  unlockAllPreview: boolean;
  onToggleUnlockAll: () => void;
  onSelectStage: (stageId: number) => void;
  onClose: () => void;
}) {
  const latestUnlockedId = progress.filter((p) => p.unlocked).slice(-1)[0]?.stageId || 1;
  const defaultWorld = Math.min(4, Math.max(1, Math.ceil(latestUnlockedId / 5))) as WorldId;
  const [activeWorld, setActiveWorld] = useState<WorldId>(defaultWorld);

  const clearedCount = progress.filter((p) => p.cleared).length;
  const worldMeta = WORLD_INFO.find((w) => w.id === activeWorld) || WORLD_INFO[0];
  const worldStages = WORLD_LEVELS[activeWorld] || [];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d243d]/72 p-3 sm:p-5 backdrop-blur-none">
      <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col gap-4 overflow-y-auto rounded-3xl border-2 border-[#f2c86f] bg-gradient-to-b from-[#1e4d7b] to-[#112a45] p-5 text-white shadow-2xl sm:p-6">
        {/* Top Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-2xl font-bold text-[#fff3cf] sm:text-3xl">
                4-World Sky Map
              </h2>
              <span className="rounded-lg border border-[#ffd978]/45 bg-[#102944]/85 px-2.5 py-0.5 text-xs font-extrabold text-[#ffe487] tabular-nums whitespace-nowrap">
                {clearedCount} / {RAW_LEVELS.length} Cleared
              </span>
            </div>
            <p className="mt-1 text-xs text-[#c7e3ff] sm:text-sm">
              Journey across 4 realms and 20 handcrafted sky stages to reclaim the Sacred Tree.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {grandMasterReceipt && (
              <button
                type="button"
                onClick={() =>
                  downloadJsonFile(grandMasterReceipt, 'primus-skybound-grand-master-20.json')
                }
                className="flex items-center gap-1.5 rounded-xl border border-[#8effd2]/60 bg-[#124a42] px-3 py-2 text-xs font-bold text-[#ccffea] transition hover:bg-[#196358] cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Grand Master 20/20 Proof</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleUnlockAll}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                unlockAllPreview
                  ? 'border-[#ffe28a] bg-[#f0a42a] text-[#291503]'
                  : 'border-white/30 bg-[#123252]/85 text-[#e6f3ff] hover:bg-[#1a436e]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>
                {unlockAllPreview ? 'All 20 Unlocked (Preview)' : 'Unlock All Stages (Preview)'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Stage Select"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* World Clear Crests Strip */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {WORLD_INFO.map((w) => {
            const crest = worldCrests.find((c) => c.worldId === w.id);
            return (
              <div
                key={w.id}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                  crest
                    ? 'border-[#ffd978]/65 bg-[#123a46]/85 text-[#fff7db]'
                    : 'border-white/12 bg-[#0e243b]/70 text-[#97b7d6]'
                }`}
              >
                <Award
                  className="h-4 w-4 shrink-0"
                  style={{ color: crest ? w.accentHex : 'rgba(255,255,255,0.28)' }}
                />
                <div className="min-w-0">
                  <div className="truncate font-bold">World {w.id} Crest</div>
                  <div className="truncate text-[10px] opacity-85">
                    {crest ? `${w.bossName} Defeated` : `Defeat Stage ${w.bossStageId} Boss`}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 4 World Selector Tabs */}
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {WORLD_INFO.map((w) => {
            const stages = WORLD_LEVELS[w.id];
            const worldCleared = stages.filter(
              (lvl) => progress.find((p) => p.stageId === lvl.id)?.cleared
            ).length;
            const selected = activeWorld === w.id;
            const startNum = (w.id - 1) * 5 + 1;
            const endNum = w.id * 5;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setActiveWorld(w.id)}
                className={`flex flex-col rounded-2xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                  selected
                    ? `border-[#ffe28a] bg-gradient-to-b ${w.badgeBg} shadow-[0_0_16px_rgba(255,217,120,0.22)]`
                    : 'border-white/20 bg-[#133252]/75 hover:border-white/40 hover:bg-[#194069]/85'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span style={{ color: w.accentHex }}>
                    World {w.id} ({startNum}–{endNum})
                  </span>
                  <span className="text-[#e6f3ff] tabular-nums">{worldCleared}/5</span>
                </div>
                <div className="mt-0.5 truncate text-sm font-extrabold text-[#fff8e6]">
                  {w.name}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active World Subtitle */}
        <div className="flex items-center justify-between rounded-xl border border-white/15 bg-[#0f2944]/75 px-4 py-2 text-xs text-[#d6ebff]">
          <span className="font-semibold">{worldMeta.subtitle}</span>
          <span className="hidden font-bold text-[#ffd978] sm:inline whitespace-nowrap">
            Boss: {worldMeta.bossName}
          </span>
        </div>

        {/* 5 Stage Nodes for Selected World */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {worldStages.map((lvl) => {
            const st = progress.find((p) => p.stageId === lvl.id);
            const unlocked = unlockAllPreview || (st?.unlocked ?? lvl.id === 1);
            const stars = st?.bestStars ?? 0;
            return (
              <button
                key={lvl.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectStage(lvl.id)}
                className={`group relative flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                  unlocked
                    ? lvl.isBossStage
                      ? 'border-[#ffd978] bg-gradient-to-b from-[#3d3169]/90 to-[#1f3b6e]/90 hover:-translate-y-1 hover:border-[#fff0a8] cursor-pointer'
                      : 'border-[#e6c473]/60 bg-[#21588c]/75 hover:-translate-y-1 hover:border-[#ffe28a] hover:bg-[#2869a6]/90 cursor-pointer'
                    : 'border-white/15 bg-[#0f2942]/60 opacity-65 cursor-not-allowed'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-[#ffd978]">
                    <span className="flex items-center gap-1">
                      {lvl.isBossStage && <Crown className="h-3.5 w-3.5 text-[#ffd447]" />}
                      <span>Stage {lvl.id}</span>
                    </span>
                    {!unlocked ? (
                      <Lock className="h-3.5 w-3.5 text-white/60" />
                    ) : st?.verified ? (
                      <ShieldCheck className="h-4 w-4 text-[#86efac]" />
                    ) : null}
                  </div>
                  <h3 className="font-display mt-1.5 text-base font-bold leading-tight text-[#fff9e8]">
                    {lvl.name}
                  </h3>
                  <p className="mt-1 text-xs text-[#c7e2fc]">{lvl.subtitle}</p>
                </div>

                <div className="mt-4 flex flex-col gap-2 border-t border-white/15 pt-3">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`h-4 w-4 ${
                          n <= stars ? 'fill-[#ffd447] text-[#ffd447]' : 'text-white/25'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#e6f3ff] tabular-nums">
                    <span>Best {st?.bestCoins ?? 0} coins</span>
                    {unlocked && (
                      <ChevronRight className="h-3.5 w-3.5 text-[#ffd978] transition group-hover:translate-x-0.5" />
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function LeaderboardModal({
  entries,
  playerName,
  onSaveName,
  onClose,
}: {
  entries: LeaderboardEntry[];
  playerName: string;
  onSaveName: (name: string) => void;
  onClose: () => void;
}) {
  const [nameInput, setNameInput] = useState(playerName);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d243d]/65 p-4 backdrop-blur-none">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col gap-4 rounded-3xl border-2 border-[#f2c86f] bg-gradient-to-b from-[#1e4d7b] to-[#13314f] p-6 text-white shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-7 w-7 text-[#ffd966]" />
            <div>
              <h2 className="font-display text-2xl font-bold text-[#fff3cf]">Verified Leaderboard</h2>
              <p className="text-xs text-[#c7e3ff]">Local runs verified by Primus integrity checksums.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Leaderboard"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Explorer Name Field */}
        <div className="flex items-center gap-2">
          <label htmlFor="player-name" className="text-xs font-semibold text-[#d7ebff] whitespace-nowrap">
            Explorer Name
          </label>
          <input
            id="player-name"
            type="text"
            maxLength={18}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            className="flex-1 rounded-xl border border-white/25 bg-[#0e263f]/80 px-3 py-1.5 text-sm font-semibold text-white outline-none focus:border-[#ffd966]"
          />
          <button
            type="button"
            onClick={() => onSaveName(nameInput)}
            className="rounded-xl bg-[#f0a42a] px-4 py-1.5 text-xs font-bold text-[#2b1704] hover:bg-[#ffba47] cursor-pointer"
          >
            Save
          </button>
        </div>

        <div className="flex-1 overflow-y-auto pr-1">
          {entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/15 bg-[#0f2942]/50 py-12 text-center text-sm text-[#c7e3ff]">
              <ShieldCheck className="mb-2 h-8 w-8 text-[#ffd966]/70" />
              <p>Complete your first sky island to claim a verified spot.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-white/15 text-[11px] text-[#b8d9f7]">
                <tr>
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">Explorer</th>
                  <th className="py-2 pr-2">Stage</th>
                  <th className="py-2 pr-2 text-right">Score</th>
                  <th className="py-2 pr-2 text-right">Time</th>
                  <th className="py-2 text-right">Trust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 tabular-nums">
                {entries.slice(0, 12).map((row, idx) => (
                  <tr key={row.id} className="hover:bg-white/5">
                    <td className="py-2.5 pr-2 font-bold text-[#ffd966]">{idx + 1}</td>
                    <td className="py-2.5 pr-2 font-semibold">{row.playerName}</td>
                    <td className="py-2.5 pr-2 text-[#cce5ff]">{row.stageName}</td>
                    <td className="py-2.5 pr-2 text-right font-bold">{row.score}</td>
                    <td className="py-2.5 pr-2 text-right text-[#cce5ff]">{formatTime(row.clearTimeMs)}</td>
                    <td className="py-2.5 text-right">
                      {row.verified ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#86efac]">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Verified
                        </span>
                      ) : (
                        <span className="text-[#fca5a5]">Flagged</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

export function ControlsModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d243d]/65 p-4 backdrop-blur-none">
      <div className="flex w-full max-w-2xl flex-col gap-4 rounded-3xl border-2 border-[#f2c86f] bg-gradient-to-b from-[#1e4d7b] to-[#13314f] p-6 text-white shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-[#fff3cf]">Controls & Field Guide</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Controls"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Concept Art Preview cleanly referencing attached key art */}
        <div className="overflow-hidden rounded-2xl border border-[#f2c86f]/45 bg-[#0f2942]">
          <img
            src="/assets/aistudio/photo_1_2026-12-24_15-41-18_97d04e37.jpg"
            alt="Primus Skybound Key Artwork"
            referrerPolicy="no-referrer"
            className="h-44 w-full object-cover object-center sm:h-52"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-xl bg-[#0f2942]/70 px-4 py-2.5">
            <span className="font-semibold text-[#d7ebff]">Move Left / Right</span>
            <span className="font-mono text-xs text-[#ffd966]">A / D or Arrows</span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-[#0f2942]/70 px-4 py-2.5">
            <span className="font-semibold text-[#d7ebff]">Jump / Double Jump / Glide</span>
            <span className="font-mono text-xs text-[#ffd966]">Space / W / Up</span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-[#0f2942]/70 px-4 py-2.5">
            <span className="font-semibold text-[#d7ebff]">Shadow Dash (Invincible)</span>
            <span className="font-mono text-xs text-[#80e5ff]">Shift / K</span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-[#0f2942]/70 px-4 py-2.5">
            <span className="font-semibold text-[#d7ebff]">Sunburst Wing Slash</span>
            <span className="font-mono text-xs text-[#ffd966]">J / E / X</span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-[#0f2942]/70 px-4 py-2.5">
            <span className="font-semibold text-[#d7ebff]">Pause / Resume</span>
            <span className="font-mono text-xs text-[#cce5ff]">Esc / P</span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-[#0f2942]/70 px-4 py-2.5">
            <span className="font-semibold text-[#d7ebff]">Quick Restart Stage</span>
            <span className="font-mono text-xs text-[#cce5ff]">R</span>
          </div>
        </div>

        <p className="text-xs text-[#c7e3ff]">
          Hold Jump in mid-air to glide through waterfall updrafts and golden Wind Gust streams, bounce skyward off Cloud Pads, and time jumps across shimmering Phase Platforms. Strike cracked blocks, foes, and Runic Obelisks with Sunburst Wing Slash, and Shadow Dash right through cyan and prism barriers!
        </p>
      </div>
    </div>
  );
}

export function PauseModal({
  stageName,
  onResume,
  onRestart,
  onStages,
  onTitle,
}: {
  stageName: string;
  onResume: () => void;
  onRestart: () => void;
  onStages: () => void;
  onTitle: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c2138]/60 p-4 backdrop-blur-none">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-3xl border-2 border-[#f2c86f] bg-gradient-to-b from-[#1f5182] to-[#133252] p-7 text-center text-white shadow-2xl">
        <h2 className="font-display text-3xl font-bold text-[#fff4d1]">Paused</h2>
        <p className="text-sm text-[#c7e3ff]">{stageName}</p>
        <div className="flex w-full flex-col gap-2.5 pt-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full rounded-full border-2 border-[#fff0b3] bg-gradient-to-b from-[#ffca45] to-[#cc6b0e] py-2.5 font-extrabold text-white shadow-md hover:brightness-105 cursor-pointer"
          >
            Resume Adventure
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-white/30 bg-white/10 py-2.5 text-sm font-bold text-white hover:bg-white/20 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Restart Stage</span>
          </button>
          <button
            type="button"
            onClick={onStages}
            className="w-full rounded-full border border-white/30 bg-white/10 py-2.5 text-sm font-bold text-white hover:bg-white/20 cursor-pointer"
          >
            Stage Select
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full rounded-full py-2 text-xs font-semibold text-[#c7e3ff] hover:text-white cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
}

export function GameOverModal({
  hud,
  onRestart,
  onStages,
}: {
  hud: HudSnapshot;
  onRestart: () => void;
  onStages: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#181326]/70 p-4 backdrop-blur-none">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-3xl border-2 border-[#d48c7a] bg-gradient-to-b from-[#3d293e] to-[#211929] p-7 text-center text-white shadow-2xl">
        <h2 className="font-display text-3xl font-bold text-[#ffdfcf]">Fallen from the Skies</h2>
        <p className="text-sm text-[#e8ccd8]">
          {hud.levelName} · {hud.coins} coins · {hud.score} pts
        </p>
        <div className="flex w-full flex-col gap-2.5 pt-2">
          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#fff0b3] bg-gradient-to-b from-[#ffca45] to-[#cc6b0e] py-2.5 font-extrabold text-white shadow-md hover:brightness-105 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Try Again</span>
          </button>
          <button
            type="button"
            onClick={onStages}
            className="w-full rounded-full border border-white/25 bg-white/10 py-2.5 text-sm font-bold text-white hover:bg-white/20 cursor-pointer"
          >
            Stage Select
          </button>
        </div>
      </div>
    </div>
  );
}

export function VictoryModal({
  receipt,
  hasNextStage,
  onNextStage,
  onReplay,
  onStages,
}: {
  receipt: PrimusRunReceipt;
  hasNextStage: boolean;
  onNextStage: () => void;
  onReplay: () => void;
  onStages: () => void;
}) {
  const [showReceipt, setShowReceipt] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(receipt, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = () => {
    downloadJsonFile(receipt, `primus-skybound-receipt-stage-${receipt.stageId}.json`);
  };

  const bossHeading =
    receipt.stageId === 5
      ? 'Colossus Purified!'
      : receipt.stageId === 10
      ? 'Wind Wyvern Tamed!'
      : receipt.stageId === 15
      ? 'Prism Warden Shattered!'
      : receipt.stageId === 20
      ? 'Sacred Tree Reclaimed!'
      : 'Island Cleared!';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c2138]/70 p-4 backdrop-blur-none">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col items-center gap-4 overflow-y-auto rounded-3xl border-2 border-[#f2c86f] bg-gradient-to-b from-[#1f5282] to-[#122e4a] p-6 text-center text-white shadow-2xl">
        <div className="flex items-center gap-1.5">
          {[1, 2, 3].map((n) => (
            <Star
              key={n}
              className={`h-8 w-8 drop-shadow ${
                n <= receipt.stars ? 'fill-[#ffd447] text-[#ffd447]' : 'text-white/25'
              }`}
            />
          ))}
        </div>

        <div>
          <h2 className="font-display text-3xl font-extrabold text-[#fff4cf]">{bossHeading}</h2>
          <p className="text-sm font-medium text-[#cbe5ff]">
            World {receipt.worldId} · Stage {receipt.stageId}: {receipt.stageName}
          </p>
        </div>

        {receipt.worldCrestAwarded && (
          <div className="flex w-full items-center gap-2.5 rounded-2xl border border-[#ffd978]/65 bg-[#332754]/85 px-4 py-2.5 text-left">
            <Award className="h-6 w-6 shrink-0 text-[#ffd447]" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#ffe99e]">
                World {receipt.worldCrestAwarded.worldId} Clear Crest Awarded!
              </div>
              <div className="truncate text-[11px] text-[#e0d6ff]">
                {receipt.worldCrestAwarded.bossName} Defeated
              </div>
            </div>
          </div>
        )}

        {receipt.grandMasterReceipt && (
          <div className="flex w-full flex-col gap-2 rounded-2xl border border-[#8effd2]/65 bg-[#12453e]/85 p-3.5 text-left">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#b8ffe4]">
              <Sparkles className="h-4 w-4 shrink-0 text-[#8effd2]" />
              <span>{receipt.grandMasterReceipt.title}</span>
            </div>
            <p className="text-[11px] text-[#d6fff0]">
              All 20 stages and 4 World Guardians cleared! Total Score:{' '}
              {receipt.grandMasterReceipt.totalScore}
            </p>
            <button
              type="button"
              onClick={() =>
                downloadJsonFile(
                  receipt.grandMasterReceipt,
                  'primus-skybound-grand-master-20.json'
                )
              }
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#257a6c] py-1.5 text-xs font-bold text-white transition hover:bg-[#2f9685] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download Grand Master 20/20 Proof</span>
            </button>
          </div>
        )}

        {/* Clean Stats Row */}
        <div className="grid w-full grid-cols-3 gap-2 rounded-2xl bg-[#0e263f]/70 p-3 text-center tabular-nums">
          <div>
            <div className="text-[11px] text-[#b4d7fa]">Score</div>
            <div className="text-lg font-extrabold text-[#ffe487]">{receipt.score}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#b4d7fa]">Coins</div>
            <div className="text-lg font-extrabold text-white">{receipt.coins}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#b4d7fa]">Time</div>
            <div className="text-lg font-extrabold text-white">{formatTime(receipt.clearTimeMs)}</div>
          </div>
        </div>

        {/* Optional Clickable Primus Verified Seal */}
        <button
          type="button"
          onClick={() => setShowReceipt((v) => !v)}
          className={`flex w-full items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-bold transition cursor-pointer ${
            receipt.verified
              ? 'border-[#86efac]/55 bg-[#123d30]/70 text-[#b8ffd4] hover:bg-[#164d3c]/85'
              : 'border-[#fca5a5]/55 bg-[#472024]/70 text-[#fecaca]'
          }`}
        >
          <ShieldCheck className="h-5 w-5" />
          <span>{receipt.verified ? 'Verified by Primus' : 'Verification Flagged'}</span>
          <span className="ml-1 text-xs font-medium opacity-80">
            · {showReceipt ? 'Hide Proof' : 'Inspect Receipt'}
          </span>
        </button>

        {showReceipt && (
          <div className="flex w-full flex-col gap-2 rounded-2xl border border-white/15 bg-[#0a1d30] p-3 text-left">
            <div className="flex items-center justify-between text-[11px] text-[#9fd0ff]">
              <span className="flex items-center gap-1 font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#86efac]" />
                {receipt.mode === 'SANDBOX' ? 'Sandbox Attestation' : 'Live zkTLS Hook'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-semibold text-white hover:bg-white/20 cursor-pointer"
                >
                  <Copy className="h-3 w-3" />
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-semibold text-white hover:bg-white/20 cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  JSON
                </button>
              </div>
            </div>
            <pre className="max-h-36 overflow-auto font-mono text-[10px] leading-relaxed text-[#cfe6ff]">
{JSON.stringify(
  {
    receiptId: receipt.receiptId,
    attestationHash: receipt.attestationHash.slice(0, 26) + '...',
    runDigest: receipt.runDigest.slice(0, 26) + '...',
    verified: receipt.verified,
    zeroDamage: receipt.zeroDamage,
    checks: receipt.checks,
    note: receipt.statusNote,
  },
  null,
  2
)}
            </pre>
          </div>
        )}

        <div className="flex w-full flex-col gap-2 pt-1">
          {hasNextStage ? (
            <button
              type="button"
              onClick={onNextStage}
              className="w-full rounded-full border-2 border-[#fff0b3] bg-gradient-to-b from-[#ffca45] to-[#cc6b0e] py-3 text-base font-extrabold text-white shadow-lg hover:brightness-105 cursor-pointer"
            >
              Next Sky Island
            </button>
          ) : (
            <button
              type="button"
              onClick={onStages}
              className="w-full rounded-full border-2 border-[#fff0b3] bg-gradient-to-b from-[#ffca45] to-[#cc6b0e] py-3 text-base font-extrabold text-white shadow-lg hover:brightness-105 cursor-pointer"
            >
              Return to Sky Map
            </button>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onReplay}
              className="flex-1 rounded-full border border-white/25 bg-white/10 py-2 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
            >
              Replay Stage
            </button>
            <button
              type="button"
              onClick={onStages}
              className="flex-1 rounded-full border border-white/25 bg-white/10 py-2 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
            >
              Stage Select
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
