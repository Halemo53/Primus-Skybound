import type { Coin, LevelSkyTheme, WorldId } from '../types';

export interface WorldMeta {
  id: WorldId;
  name: string;
  subtitle: string;
  bossStageId: number;
  bossName: string;
  accentHex: string;
  badgeBg: string;
}

export const WORLD_INFO: WorldMeta[] = [
  {
    id: 1,
    name: 'Emerald Sky-Islands',
    subtitle: 'Sunlit Floating Ruins & Cascading Waterfalls',
    bossStageId: 5,
    bossName: 'Corrupted Stone Colossus',
    accentHex: '#7ef08a',
    badgeBg: 'from-[#1f6b56] to-[#13423a]',
  },
  {
    id: 2,
    name: 'Golden Wind Spires',
    subtitle: 'Amber Sandstone Canyons, Windmills & Gale Streams',
    bossStageId: 10,
    bossName: 'Tempest Wind Wyvern',
    accentHex: '#ffd15c',
    badgeBg: 'from-[#8a5218] to-[#4f2c0b]',
  },
  {
    id: 3,
    name: 'Twilight Crystal Isles',
    subtitle: 'Starlit Amethyst Ruins, Phase Bridges & Prism Gates',
    bossStageId: 15,
    bossName: 'Eclipse Prism Warden',
    accentHex: '#c48aff',
    badgeBg: 'from-[#472578] to-[#261347]',
  },
  {
    id: 4,
    name: 'Crown of the Sacred Tree',
    subtitle: 'Ivory Marble Citadel, Sacred Roots & Grand Finale',
    bossStageId: 20,
    bossName: 'Sovereign Shadow Overlord',
    accentHex: '#8effd2',
    badgeBg: 'from-[#1c5e5b] to-[#11333b]',
  },
];

export function coinArc(
  prefix: string,
  startX: number,
  endX: number,
  baseY: number,
  arcHeight: number,
  count: number
): Coin[] {
  const out: Coin[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = Math.round(startX + (endX - startX) * t);
    const y = Math.round(baseY - Math.sin(t * Math.PI) * arcHeight);
    out.push({ id: `${prefix}_${i}`, x, y, kind: 'coin', value: 1, bobOffset: i * 0.6 });
  }
  return out;
}

export function coinRow(
  prefix: string,
  startX: number,
  y: number,
  spacing: number,
  count: number
): Coin[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}_${i}`,
    x: startX + i * spacing,
    y,
    kind: 'coin' as const,
    value: 1,
    bobOffset: i * 0.45,
  }));
}

export function world2Sky(castleScale: number, castleOffsetY: number): LevelSkyTheme {
  return {
    top: '#8c3b52',
    mid: '#de7e45',
    horizon: '#ffe1a1',
    cloudTint: '#ffe8c9',
    castleScale,
    castleOffsetY,
    sunX: 0.72,
    sunY: 0.22,
    sunColor: '#ffcf70',
    mistColor: 'rgba(255, 221, 166, 0.55)',
    sunLightColor: '#ffd89c',
    hemiSkyColor: '#ffcca1',
    hemiGroundColor: '#7a4d2c',
    showStars: false,
    moteColor: '#ffdf78',
  };
}

export function world3Sky(castleScale: number, castleOffsetY: number): LevelSkyTheme {
  return {
    top: '#16113b',
    mid: '#3b256e',
    horizon: '#8b57b8',
    cloudTint: '#b89be0',
    castleScale,
    castleOffsetY,
    sunX: 0.26,
    sunY: 0.16,
    sunColor: '#d9b8ff',
    mistColor: 'rgba(176, 134, 245, 0.42)',
    sunLightColor: '#cbbdff',
    hemiSkyColor: '#8d75e6',
    hemiGroundColor: '#362354',
    showStars: true,
    moteColor: '#b58cff',
  };
}

export function world4Sky(castleScale: number, castleOffsetY: number): LevelSkyTheme {
  return {
    top: '#0f4c5c',
    mid: '#2b8a88',
    horizon: '#d4f7c5',
    cloudTint: '#f2fff2',
    castleScale,
    castleOffsetY,
    sunX: 0.5,
    sunY: 0.14,
    sunColor: '#fff2ad',
    mistColor: 'rgba(209, 255, 219, 0.52)',
    sunLightColor: '#fff5cf',
    hemiSkyColor: '#a6f0dc',
    hemiGroundColor: '#5c5e42',
    showStars: false,
    moteColor: '#aaffcf',
  };
}
