import { ArrowLeft, ArrowRight, ArrowUp, Crown, Pause, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { OwlPortrait } from './OwlPortrait';
import type { HudSnapshot, PrimusMode } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  primusMode: PrimusMode;
  onToggleMute: () => void;
  onTogglePrimusMode: () => void;
  onPause: () => void;
  onTouchControl: (control: 'left' | 'right' | 'jump', active: boolean) => void;
  onTriggerAction: (action: 'dash' | 'slash') => void;
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 28 26" className="h-6 w-6 sm:h-7 sm:w-7 drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)]">
      <defs>
        <linearGradient id={filled ? 'heartFill' : 'heartEmpty'} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={filled ? '#ff6d66' : '#6e4a30'} />
          <stop offset="52%" stopColor={filled ? '#e8342e' : '#4a2f1d'} />
          <stop offset="100%" stopColor={filled ? '#ad1c18' : '#2e1b0f'} />
        </linearGradient>
      </defs>
      <path
        d="M14 23.5C12.2 21.8 3 15.2 3 8.4C3 4.8 5.9 2 9.2 2C11.3 2 13.1 3.1 14 4.8C14.9 3.1 16.7 2 18.8 2C22.1 2 25 4.8 25 8.4C25 15.2 15.8 21.8 14 23.5Z"
        fill={`url(#${filled ? 'heartFill' : 'heartEmpty'})`}
        stroke="#4a260e"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      {filled && (
        <ellipse cx="9.2" cy="7.4" rx="2.8" ry="1.8" transform="rotate(-24 9.2 7.4)" fill="rgba(255,255,255,0.68)" />
      )}
    </svg>
  );
}

export function GameHUD({
  hud,
  muted,
  primusMode,
  onToggleMute,
  onTogglePrimusMode,
  onPause,
  onTouchControl,
  onTriggerAction,
}: GameHUDProps) {
  const staminaPct = Math.max(0, Math.min(100, (hud.stamina / hud.maxStamina) * 100));
  const paddedCoins = String(hud.coins).padStart(3, '0');

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Row */}
      <div className="flex items-start justify-between gap-3">
        {/* TOP-LEFT GLOSSY CONSOLE-GRADE MEDALLION HUD */}
        <div className="flex items-center gap-2.5 sm:gap-3.5">
          <div className="relative shrink-0">
            <div className="h-14 w-14 overflow-hidden rounded-full border-[3.5px] border-[#f2c15a] bg-[#fce8d8] shadow-[0_6px_14px_rgba(0,0,0,0.44),inset_0_2px_4px_rgba(255,255,255,0.45)] ring-2 ring-[#5c3210] sm:h-[74px] sm:w-[74px]">
              <OwlPortrait />
            </div>
            <div className="hud-text-shadow absolute -bottom-1 -left-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#f5cb75] bg-gradient-to-b from-[#8f4d1e] to-[#572c0d] text-[10px] font-extrabold text-[#fff4d4] shadow sm:h-7 sm:w-7 sm:text-[11px]">
              P1
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-0.5" aria-label={`Health ${hud.hp} of ${hud.maxHp}`}>
              {Array.from({ length: hud.maxHp }).map((_, i) => (
                <HeartIcon key={i} filled={i < hud.hp} />
              ))}
            </div>

            {/* Beveled gold-trimmed glowing emerald stamina bar */}
            <div className="h-3.5 w-36 overflow-hidden rounded-full border-2 border-[#6e3e12] bg-[#422814]/95 p-0.5 shadow-[0_2px_6px_rgba(0,0,0,0.4),inset_0_1px_2px_rgba(0,0,0,0.6)] ring-1 ring-[#e6bd64]/50 sm:h-4 sm:w-48">
              <div
                className="h-full rounded-full bg-gradient-to-b from-[#b8ff6b] via-[#5ad936] to-[#2e8a1b] shadow-[0_0_8px_rgba(110,235,70,0.65)] transition-[width] duration-75"
                style={{ width: `${staminaPct}%` }}
              />
            </div>

            {/* Shiny Golden Coin Counter & World Indicator */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <svg viewBox="0 0 28 28" className="h-5 w-5 drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)] sm:h-6 sm:w-6">
                <circle cx="14" cy="14" r="11.5" fill="#ffd23d" stroke="#6b3e09" strokeWidth="2.4" />
                <polygon points="14,7 20,10.5 20,17.5 14,21 8,17.5 8,10.5" fill="none" stroke="#b36d0a" strokeWidth="1.9" />
              </svg>
              <span className="hud-text-shadow text-base font-extrabold tracking-wide text-[#fff7db] tabular-nums sm:text-lg">
                {paddedCoins} <span className="text-[#f5d88e]/90">/ {hud.coinTarget}</span>
              </span>
              <span className="hud-text-shadow text-xs font-bold text-[#ffe6a3] tabular-nums">
                · W{hud.worldId}-{hud.levelId}
              </span>
              {hud.switchesRequired > 0 && (
                <span className="hud-text-shadow text-xs font-bold text-[#9cf0ff] tabular-nums">
                  · Obelisks {hud.switchesActivated}/{hud.switchesRequired}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* CENTER ORNATE BOSS BAR */}
        {hud.boss && (
          <div className="hidden min-w-[280px] flex-1 max-w-md flex-col items-center gap-1.5 pt-0.5 md:flex">
            <div className="flex w-full items-center justify-between px-1">
              <div className="flex items-center gap-1.5">
                <Crown className="h-4 w-4 text-[#ffd75e] drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)]" />
                <span className="hud-text-shadow text-xs font-extrabold tracking-wide text-[#fff7db]">
                  {hud.boss.name}
                </span>
              </div>
              <span
                className={`hud-text-shadow text-[11px] font-extrabold tracking-wide tabular-nums ${
                  hud.boss.stunned
                    ? 'text-[#ffe46b]'
                    : hud.boss.phase >= 2
                    ? 'text-[#ff789e]'
                    : 'text-[#e0c4ff]'
                }`}
              >
                {hud.boss.stunned
                  ? 'Core Exposed!'
                  : hud.boss.phase >= 3
                  ? 'Phase 3 Fury'
                  : hud.boss.phase === 2
                  ? 'Phase 2'
                  : 'Phase 1'}
              </span>
            </div>
            <div className="relative h-4.5 w-full overflow-hidden rounded-full border-2 border-[#f2c15a] bg-[#1b1126]/95 p-0.5 shadow-[0_6px_16px_rgba(0,0,0,0.52),inset_0_2px_4px_rgba(0,0,0,0.75)] ring-2 ring-[#4f260c]">
              <div
                className={`h-full rounded-full transition-[width] duration-100 ${
                  hud.boss.stunned
                    ? 'bg-gradient-to-r from-[#ffd447] via-[#fff299] to-[#ffbe3b] shadow-[0_0_12px_rgba(255,224,96,0.85)]'
                    : hud.boss.phase >= 2
                    ? 'bg-gradient-to-r from-[#b81d65] via-[#ff3864] to-[#ff8547] shadow-[0_0_10px_rgba(255,56,100,0.65)]'
                    : 'bg-gradient-to-r from-[#8c36eb] via-[#c74698] to-[#ff6f47]'
                }`}
                style={{ width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* TOP-RIGHT COMPACT UTILITIES (solid translucent rgba — no backdrop-filter over WebGL!) */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePrimusMode}
            title="Switch between Sandbox Play Mode and Live Primus zkTLS Mode"
            className="hidden items-center gap-1.5 rounded-full border border-white/40 bg-[#193b61]/82 px-3 py-1.5 text-xs font-semibold text-[#fff7e0] transition hover:bg-[#1e4978] focus-visible:outline-2 focus-visible:outline-[#ffd966] sm:flex whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#ffd966]" />
            <span>{primusMode === 'SANDBOX' ? 'Sandbox Verify' : 'Live zkTLS'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/40 bg-[#193b61]/82 text-white transition hover:bg-[#1e4978] focus-visible:outline-2 focus-visible:outline-[#ffd966] cursor-pointer"
          >
            {muted ? <VolumeX className="h-4.5 w-4.5" /> : <Volume2 className="h-4.5 w-4.5" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/40 bg-[#193b61]/82 text-white transition hover:bg-[#1e4978] focus-visible:outline-2 focus-visible:outline-[#ffd966] cursor-pointer"
          >
            <Pause className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>

      {/* Subtle floating toast */}
      {hud.toastMessage && (
        <div className="pointer-events-none flex justify-center">
          <div className="hud-text-shadow rounded-full border border-white/25 bg-[#1a314d]/82 px-5 py-1.5 text-center text-sm font-bold text-[#fff6d6]">
            {hud.toastMessage}
          </div>
        </div>
      )}

      {/* Mobile Ornate Boss Bar */}
      {hud.boss && (
        <div className="mx-auto flex w-full max-w-xs flex-col items-center gap-1 md:hidden">
          <div className="flex w-full items-center justify-between px-1">
            <span className="hud-text-shadow flex items-center gap-1 text-[11px] font-extrabold text-[#fff7db]">
              <Crown className="h-3.5 w-3.5 text-[#ffd75e]" />
              {hud.boss.name}
            </span>
            <span className="hud-text-shadow text-[10px] font-bold text-[#ffe46b]">
              {hud.boss.stunned
                ? 'Core Exposed!'
                : hud.boss.phase >= 3
                ? 'Phase 3 Fury'
                : hud.boss.phase === 2
                ? 'Phase 2'
                : 'Phase 1'}
            </span>
          </div>
          <div className="h-3.5 w-full overflow-hidden rounded-full border-2 border-[#f2c15a] bg-[#1b1126]/95 p-0.5 shadow-lg ring-1 ring-[#4f260c]">
            <div
              className={`h-full rounded-full transition-[width] duration-100 ${
                hud.boss.stunned
                  ? 'bg-gradient-to-r from-[#ffd447] to-[#fff299]'
                  : hud.boss.phase >= 2
                  ? 'bg-gradient-to-r from-[#b81d65] to-[#ff8547]'
                  : 'bg-gradient-to-r from-[#8c36eb] to-[#ff6f47]'
              }`}
              style={{ width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Bottom Row: Touch Move Pad + 3 Glossy Circular Skill Buttons */}
      <div className="flex items-end justify-between gap-4">
        <div className="pointer-events-auto flex items-center gap-2.5 lg:hidden">
          <button
            type="button"
            aria-label="Move Left"
            onPointerDown={() => onTouchControl('left', true)}
            onPointerUp={() => onTouchControl('left', false)}
            onPointerLeave={() => onTouchControl('left', false)}
            onPointerCancel={() => onTouchControl('left', false)}
            className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/65 bg-[#1a4878]/80 text-white shadow-lg active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="h-7 w-7" />
          </button>
          <button
            type="button"
            aria-label="Move Right"
            onPointerDown={() => onTouchControl('right', true)}
            onPointerUp={() => onTouchControl('right', false)}
            onPointerLeave={() => onTouchControl('right', false)}
            onPointerCancel={() => onTouchControl('right', false)}
            className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/65 bg-[#1a4878]/80 text-white shadow-lg active:scale-95 cursor-pointer"
          >
            <ArrowRight className="h-7 w-7" />
          </button>
        </div>

        <div className="hidden lg:block" />

        {/* BOTTOM-RIGHT 3 GLOSSY TACTILE SKILL BUTTONS */}
        <div className="pointer-events-auto flex items-end gap-3 sm:gap-4">
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              aria-label="Jump and Wing Glide"
              onPointerDown={() => onTouchControl('jump', true)}
              onPointerUp={() => onTouchControl('jump', false)}
              onPointerLeave={() => onTouchControl('jump', false)}
              onPointerCancel={() => onTouchControl('jump', false)}
              className="flex h-13 w-13 items-center justify-center rounded-full border-[3px] border-[#c4ebff] bg-gradient-to-b from-[#4da6f0] via-[#2670be] to-[#13427d] text-white shadow-[0_6px_16px_rgba(12,48,96,0.52),inset_0_3px_5px_rgba(255,255,255,0.5)] transition active:scale-95 sm:h-15 sm:w-15 cursor-pointer"
            >
              <ArrowUp className="h-7 w-7 stroke-[2.8]" />
            </button>
            <span className="hud-text-shadow text-[10px] font-bold text-[#e6f5ff]">Space</span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              aria-label="Shadow Dash"
              onPointerDown={() => onTriggerAction('dash')}
              className={`flex h-13 w-13 items-center justify-center rounded-full border-[3px] border-[#c4ebff] bg-gradient-to-b from-[#4da6f0] via-[#2468b5] to-[#113d73] text-white shadow-[0_6px_16px_rgba(12,48,96,0.52),inset_0_3px_5px_rgba(255,255,255,0.5)] transition active:scale-95 sm:h-15 sm:w-15 cursor-pointer ${
                hud.dashReady ? 'opacity-100 ring-2 ring-[#8fe6ff]/60' : 'opacity-55 grayscale-[30%]'
              }`}
            >
              <svg viewBox="0 0 28 28" className="h-7 w-7" fill="currentColor">
                <circle cx="18" cy="6.5" r="2.7" />
                <path d="M9.5 12.2l4.5-2.6 4.2 2.4 3.5-1.5 1 2.2-4.6 2-2.2-1.2-2.5 3.6 3.5 3.3-1.4 4.8-2.4-.7 1-3.3-3.4-2.8-3.6 3.6-1.8-1.8 4.4-4.4 1.3-2.4-2.8 1.4-1-2.2z" />
                <path d="M2 12h4v1.8H2zM3 16h3.5v1.8H3z" opacity="0.85" />
              </svg>
            </button>
            <span className="hud-text-shadow text-[10px] font-bold text-[#e6f5ff]">Shift</span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              aria-label="Sunburst Wing Slash"
              onPointerDown={() => onTriggerAction('slash')}
              className={`relative flex h-16 w-16 items-center justify-center rounded-full border-[3.5px] border-[#fff3be] bg-gradient-to-b from-[#ffd459] via-[#f29524] to-[#bd5508] text-white shadow-[0_0_26px_rgba(255,202,74,0.85),0_6px_16px_rgba(74,32,4,0.55),inset_0_3px_6px_rgba(255,255,255,0.62)] transition active:scale-95 sm:h-[78px] sm:w-[78px] cursor-pointer ${
                hud.slashReady ? 'opacity-100 ring-2 ring-[#ffe999]/75' : 'opacity-65'
              }`}
            >
              <svg viewBox="0 0 36 36" className="h-9 w-9 drop-shadow-[0_2px_4px_rgba(84,36,0,0.45)] sm:h-10 sm:w-10">
                <path
                  d="M27.5 6.5 L29.5 8.5 L15.5 22.5 L13.5 20.5 Z"
                  fill="#fff9db"
                  stroke="#7a3a08"
                  strokeWidth="1.2"
                />
                <path d="M10.5 18.5 L17.5 25.5 L15.2 27.8 L8.2 20.8 Z" fill="#ffe085" />
                <path d="M9.8 26.2 L12.5 23.5 L10 21 L7.3 23.7 Z" fill="#7a3a08" />
                <path d="M19 8 L20.5 5 M28 16 L31 14.5 M25 23 L27.5 25" stroke="#fff6b8" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </button>
            <span className="hud-text-shadow text-[10px] font-bold text-[#fff2c2]">J / E</span>
          </div>
        </div>
      </div>
    </div>
  );
}
