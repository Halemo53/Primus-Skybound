import type { Coin, LevelDefinition } from './types';

function coinArc(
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

function coinRow(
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

export const RAW_LEVELS: LevelDefinition[] = [
  // ---------------------------------------------------------------------------
  // STAGE 1: EMERALD RUINS
  // ---------------------------------------------------------------------------
  {
    id: 1,
    slug: 'emerald-ruins',
    name: 'Emerald Ruins',
    subtitle: 'Sunlit Floating Sanctuary',
    width: 3400,
    height: 920,
    spawn: { x: 150, y: 500 },
    coinTarget: 100,
    sky: {
      top: '#1e72c9',
      mid: '#52a9ef',
      horizon: '#c5eaff',
      cloudTint: '#ffffff',
      castleScale: 0.72,
      castleOffsetY: 36,
      sunX: 0.22,
      sunY: 0.16,
      sunColor: '#fff6c7',
      mistColor: 'rgba(224, 245, 255, 0.58)',
    },
    platforms: [
      { id: 's1_p1', x: 40, y: 560, w: 470, h: 190, kind: 'island', hasRuin: true, hasWaterfall: true, waterfallOffset: 0.72, decorSeed: 11 },
      { id: 's1_p2', x: 615, y: 500, w: 230, h: 145, kind: 'island', decorSeed: 22 },
      { id: 's1_p3', x: 945, y: 455, w: 300, h: 155, kind: 'island', hasArch: true, decorSeed: 33 },
      { id: 's1_b1', x: 1290, y: 468, w: 170, h: 36, kind: 'bridge', decorSeed: 44 },
      { id: 's1_p4', x: 1500, y: 455, w: 380, h: 175, kind: 'island', hasRuin: true, hasWaterfall: true, waterfallOffset: 0.3, decorSeed: 55 },
      // High secret path
      { id: 's1_sec', x: 1620, y: 270, w: 190, h: 90, kind: 'pillar', decorSeed: 66 },
      { id: 's1_p5', x: 1995, y: 495, w: 240, h: 145, kind: 'island', decorSeed: 77 },
      { id: 's1_p6', x: 2340, y: 440, w: 250, h: 160, kind: 'island', hasArch: true, decorSeed: 88 },
      { id: 's1_p7', x: 2680, y: 500, w: 200, h: 125, kind: 'island', decorSeed: 99 },
      { id: 's1_end', x: 2965, y: 440, w: 360, h: 185, kind: 'island', hasRuin: true, hasArch: true, hasWaterfall: true, waterfallOffset: 0.16, decorSeed: 105 },
    ],
    updrafts: [],
    barriers: [],
    mushrooms: [
      { id: 's1_m1', x: 1545, y: 455, w: 66, bouncePower: 740 },
    ],
    breakables: [
      { id: 's1_br1', x: 1125, y: 391, w: 54, h: 64, hp: 1 },
      { id: 's1_br2', x: 2465, y: 376, w: 54, h: 64, hp: 1 },
    ],
    coins: [
      ...coinRow('s1_c1', 260, 515, 42, 5),
      ...coinArc('s1_c2', 500, 635, 480, 68, 4),
      ...coinRow('s1_c3', 660, 455, 42, 4),
      ...coinArc('s1_c4', 845, 965, 445, 62, 4),
      ...coinRow('s1_c5', 990, 410, 42, 4),
      ...coinRow('s1_c6', 1315, 422, 40, 4),
      ...coinRow('s1_c7', 1650, 222, 38, 4),
      ...coinArc('s1_c8', 1875, 2010, 455, 70, 4),
      ...coinRow('s1_c9', 2040, 448, 42, 4),
      ...coinArc('s1_c10', 2235, 2360, 435, 72, 4),
      ...coinRow('s1_c11', 2710, 452, 40, 4),
      ...coinArc('s1_c12', 2875, 2990, 440, 68, 4),
      { id: 's1_star1', x: 1090, y: 325, kind: 'star', value: 10 },
      { id: 's1_star2', x: 1715, y: 175, kind: 'star', value: 10 },
      { id: 's1_star3', x: 2560, y: 315, kind: 'star', value: 10 },
      { id: 's1_hp1', x: 2180, y: 445, kind: 'heart', value: 1 },
    ],
    chests: [
      { id: 's1_ch1', x: 1735, y: 270, rewardCoins: 18, secret: true },
      { id: 's1_ch2', x: 2490, y: 440, rewardCoins: 12 },
    ],
    obelisks: [
      { id: 's1_cp1', x: 1695, y: 455, kind: 'checkpoint' },
      { id: 's1_portal', x: 3185, y: 440, kind: 'portal' },
    ],
    enemies: [
      { id: 's1_e1', x: 740, y: 442, w: 38, h: 42, kind: 'wisp', hp: 1, maxHp: 1, patrolMinX: 645, patrolMaxX: 815 },
      { id: 's1_e2', x: 1070, y: 398, w: 38, h: 42, kind: 'wisp', hp: 1, maxHp: 1, patrolMinX: 965, patrolMaxX: 1200 },
      { id: 's1_e3', x: 2110, y: 438, w: 38, h: 42, kind: 'wisp', hp: 1, maxHp: 1, patrolMinX: 2015, patrolMaxX: 2205 },
      { id: 's1_e4', x: 2410, y: 382, w: 38, h: 42, kind: 'wisp', hp: 2, maxHp: 2, patrolMinX: 2355, patrolMaxX: 2545 },
      { id: 's1_e5', x: 2780, y: 375, w: 42, h: 32, kind: 'bat', hp: 1, maxHp: 1, patrolMinX: 2660, patrolMaxX: 2890 },
    ],
  },

  // ---------------------------------------------------------------------------
  // STAGE 2: WHISPERING WATERFALLS
  // ---------------------------------------------------------------------------
  {
    id: 2,
    slug: 'whispering-waterfalls',
    name: 'Whispering Waterfalls',
    subtitle: 'Misty Cascades & Wind Updrafts',
    width: 3750,
    height: 960,
    spawn: { x: 140, y: 540 },
    coinTarget: 100,
    sky: {
      top: '#186bb0',
      mid: '#4bb8de',
      horizon: '#c8f5ff',
      cloudTint: '#f7fdff',
      castleScale: 0.85,
      castleOffsetY: 20,
      sunX: 0.72,
      sunY: 0.17,
      sunColor: '#fff5ce',
      mistColor: 'rgba(210, 248, 255, 0.65)',
    },
    platforms: [
      { id: 's2_p1', x: 40, y: 600, w: 390, h: 190, kind: 'island', hasRuin: true, hasWaterfall: true, waterfallOffset: 0.8, decorSeed: 12 },
      // Updraft gap to upper island
      { id: 's2_p2', x: 640, y: 400, w: 280, h: 145, kind: 'island', hasWaterfall: true, waterfallOffset: 0.5, decorSeed: 24 },
      // Moving stone platform 1
      { id: 's2_mv1', x: 1000, y: 450, w: 140, h: 38, kind: 'moving', moveAx: 990, moveAy: 450, moveBx: 1220, moveBy: 450, moveSpeed: 0.85, movePhase: 0 },
      { id: 's2_p3', x: 1420, y: 495, w: 360, h: 175, kind: 'island', hasArch: true, decorSeed: 36 },
      // Dash-barrier island
      { id: 's2_p4', x: 1875, y: 495, w: 340, h: 170, kind: 'island', hasRuin: true, hasWaterfall: true, waterfallOffset: 0.25, decorSeed: 48 },
      // Hidden low alcove reachable via glide under bridge
      { id: 's2_sec', x: 2030, y: 675, w: 180, h: 95, kind: 'pillar', decorSeed: 52 },
      // Second updraft lift
      { id: 's2_p5', x: 2430, y: 340, w: 260, h: 145, kind: 'island', hasWaterfall: true, waterfallOffset: 0.72, decorSeed: 64 },
      // Moving vertical platform
      { id: 's2_mv2', x: 2770, y: 420, w: 135, h: 38, kind: 'moving', moveAx: 2770, moveAy: 330, moveBx: 2770, moveBy: 530, moveSpeed: 0.95, movePhase: 1.2 },
      { id: 's2_p6', x: 2990, y: 460, w: 240, h: 150, kind: 'island', decorSeed: 72 },
      { id: 's2_end', x: 3320, y: 410, w: 350, h: 185, kind: 'island', hasArch: true, hasRuin: true, hasWaterfall: true, waterfallOffset: 0.2, decorSeed: 84 },
    ],
    updrafts: [
      { id: 's2_u1', x: 470, y: 270, w: 140, h: 490, strength: 1.05 },
      { id: 's2_u2', x: 2245, y: 210, w: 155, h: 520, strength: 1.12 },
    ],
    barriers: [
      { id: 's2_bar1', x: 1620, y: 335, w: 26, h: 160, kind: 'dash', cyclePeriod: 3.4, activeOffset: 0 },
      { id: 's2_bar2', x: 2050, y: 335, w: 26, h: 160, kind: 'dash', cyclePeriod: 2.8, activeOffset: 1.2 },
    ],
    mushrooms: [
      { id: 's2_m1', x: 2090, y: 675, w: 66, bouncePower: 830 },
    ],
    breakables: [
      { id: 's2_br1', x: 1960, y: 431, w: 52, h: 64, hp: 1 },
    ],
    coins: [
      ...coinRow('s2_c1', 210, 550, 42, 5),
      ...coinRow('s2_c2', 525, 360, 0, 1),
      ...coinArc('s2_c3', 485, 585, 520, 120, 4),
      ...coinRow('s2_c4', 690, 355, 42, 4),
      ...coinRow('s2_c5', 1055, 395, 42, 4),
      ...coinRow('s2_c6', 1475, 448, 42, 4),
      ...coinRow('s2_c7', 1915, 448, 38, 4),
      ...coinRow('s2_c8', 2060, 628, 38, 4),
      ...coinArc('s2_c9', 2265, 2375, 430, 115, 4),
      ...coinRow('s2_c10', 2480, 295, 42, 4),
      ...coinRow('s2_c11', 3035, 412, 42, 4),
      ...coinArc('s2_c12', 3220, 3330, 410, 72, 4),
      { id: 's2_star1', x: 540, y: 245, kind: 'star', value: 10 },
      { id: 's2_star2', x: 2145, y: 610, kind: 'star', value: 10 },
      { id: 's2_star3', x: 2835, y: 255, kind: 'star', value: 10 },
      { id: 's2_hp1', x: 1715, y: 445, kind: 'heart', value: 1 },
    ],
    chests: [
      { id: 's2_ch1', x: 2165, y: 675, rewardCoins: 18, secret: true },
      { id: 's2_ch2', x: 2585, y: 340, rewardCoins: 12 },
    ],
    obelisks: [
      { id: 's2_cp1', x: 1740, y: 495, kind: 'checkpoint' },
      { id: 's2_portal', x: 3530, y: 410, kind: 'portal' },
    ],
    enemies: [
      { id: 's2_e1', x: 750, y: 295, w: 42, h: 32, kind: 'bat', hp: 1, maxHp: 1, patrolMinX: 640, patrolMaxX: 900 },
      { id: 's2_e2', x: 1510, y: 438, w: 38, h: 42, kind: 'wisp', hp: 2, maxHp: 2, patrolMinX: 1445, patrolMaxX: 1590 },
      { id: 's2_e3', x: 2090, y: 390, w: 42, h: 32, kind: 'bat', hp: 1, maxHp: 1, patrolMinX: 1960, patrolMaxX: 2210 },
      { id: 's2_e4', x: 2520, y: 285, w: 38, h: 42, kind: 'wisp', hp: 2, maxHp: 2, patrolMinX: 2445, patrolMaxX: 2645 },
      { id: 's2_e5', x: 3090, y: 402, w: 46, h: 58, kind: 'knight', hp: 3, maxHp: 3, patrolMinX: 3010, patrolMaxX: 3190 },
    ],
  },

  // ---------------------------------------------------------------------------
  // STAGE 3: SUNKEN SKY-ARCHES
  // ---------------------------------------------------------------------------
  {
    id: 3,
    slug: 'sunken-sky-arches',
    name: 'Sunken Sky-Arches',
    subtitle: 'Crumbling Pillars & Giant Mushrooms',
    width: 3900,
    height: 980,
    spawn: { x: 135, y: 550 },
    coinTarget: 100,
    sky: {
      top: '#1d69b8',
      mid: '#60aee8',
      horizon: '#ffe5bd',
      cloudTint: '#fffaf2',
      castleScale: 1.0,
      castleOffsetY: 6,
      sunX: 0.45,
      sunY: 0.14,
      sunColor: '#ffe7a3',
      mistColor: 'rgba(255, 238, 212, 0.56)',
    },
    platforms: [
      { id: 's3_p1', x: 40, y: 610, w: 380, h: 190, kind: 'island', hasArch: true, decorSeed: 19 },
      { id: 's3_cr1', x: 515, y: 575, w: 135, h: 48, kind: 'crumble', decorSeed: 21 },
      { id: 's3_cr2', x: 745, y: 525, w: 135, h: 48, kind: 'crumble', decorSeed: 23 },
      { id: 's3_p2', x: 970, y: 520, w: 340, h: 175, kind: 'island', hasRuin: true, decorSeed: 27 },
      // High secret mushroom path
      { id: 's3_hi1', x: 1120, y: 270, w: 200, h: 75, kind: 'pillar', decorSeed: 31 },
      { id: 's3_hi2', x: 1445, y: 235, w: 220, h: 75, kind: 'pillar', hasArch: true, decorSeed: 35 },
      { id: 's3_p3', x: 1420, y: 540, w: 320, h: 165, kind: 'island', hasArch: true, hasWaterfall: true, waterfallOffset: 0.68, decorSeed: 41 },
      { id: 's3_p4', x: 1850, y: 495, w: 350, h: 170, kind: 'island', hasRuin: true, decorSeed: 47 },
      { id: 's3_cr3', x: 2300, y: 490, w: 125, h: 48, kind: 'crumble', decorSeed: 53 },
      { id: 's3_cr4', x: 2515, y: 445, w: 125, h: 48, kind: 'crumble', decorSeed: 59 },
      { id: 's3_p5', x: 2735, y: 515, w: 290, h: 165, kind: 'island', hasArch: true, decorSeed: 67 },
      { id: 's3_mv1', x: 3120, y: 465, w: 150, h: 38, kind: 'moving', moveAx: 3100, moveAy: 495, moveBx: 3320, moveBy: 390, moveSpeed: 1.0, movePhase: 0.4 },
      { id: 's3_end', x: 3480, y: 395, w: 350, h: 190, kind: 'island', hasRuin: true, hasArch: true, hasWaterfall: true, waterfallOffset: 0.16, decorSeed: 79 },
    ],
    updrafts: [],
    barriers: [],
    mushrooms: [
      { id: 's3_m1', x: 1020, y: 520, w: 68, bouncePower: 830 },
      { id: 's3_m2', x: 2800, y: 515, w: 68, bouncePower: 780 },
    ],
    breakables: [
      { id: 's3_br1', x: 1560, y: 476, w: 54, h: 64, hp: 2 },
      { id: 's3_br2', x: 2045, y: 431, w: 54, h: 64, hp: 1 },
    ],
    coins: [
      ...coinRow('s3_c1', 200, 562, 42, 4),
      ...coinRow('s3_c2', 540, 520, 42, 3),
      ...coinRow('s3_c3', 770, 470, 42, 3),
      ...coinRow('s3_c4', 1165, 222, 42, 3),
      ...coinRow('s3_c5', 1485, 188, 42, 4),
      ...coinRow('s3_c6', 1480, 492, 42, 4),
      ...coinRow('s3_c7', 1915, 448, 42, 4),
      ...coinRow('s3_c8', 2320, 435, 42, 3),
      ...coinRow('s3_c9', 2535, 390, 42, 3),
      ...coinRow('s3_c10', 2845, 465, 42, 4),
      ...coinArc('s3_c11', 3130, 3360, 405, 72, 4),
      { id: 's3_star1', x: 1560, y: 150, kind: 'star', value: 10 },
      { id: 's3_star2', x: 2475, y: 310, kind: 'star', value: 10 },
      { id: 's3_star3', x: 2945, y: 290, kind: 'star', value: 10 },
      { id: 's3_hp1', x: 1990, y: 440, kind: 'heart', value: 1 },
    ],
    chests: [
      { id: 's3_ch1', x: 1595, y: 235, rewardCoins: 20, secret: true },
      { id: 's3_ch2', x: 2930, y: 515, rewardCoins: 14 },
    ],
    obelisks: [
      { id: 's3_cp1', x: 1940, y: 495, kind: 'checkpoint' },
      { id: 's3_portal', x: 3695, y: 395, kind: 'portal' },
    ],
    enemies: [
      { id: 's3_e1', x: 1185, y: 462, w: 46, h: 58, kind: 'knight', hp: 3, maxHp: 3, patrolMinX: 1100, patrolMaxX: 1275 },
      { id: 's3_e2', x: 1620, y: 410, w: 42, h: 32, kind: 'bat', hp: 1, maxHp: 1, patrolMinX: 1430, patrolMaxX: 1715 },
      { id: 's3_e3', x: 2100, y: 438, w: 46, h: 58, kind: 'knight', hp: 3, maxHp: 3, patrolMinX: 1990, patrolMaxX: 2165 },
      { id: 's3_e4', x: 2430, y: 350, w: 42, h: 32, kind: 'bat', hp: 2, maxHp: 2, patrolMinX: 2290, patrolMaxX: 2630 },
      { id: 's3_e5', x: 2900, y: 457, w: 46, h: 58, kind: 'knight', hp: 3, maxHp: 3, patrolMinX: 2820, patrolMaxX: 2990 },
      { id: 's3_e6', x: 3260, y: 345, w: 42, h: 32, kind: 'bat', hp: 1, maxHp: 1, patrolMinX: 3110, patrolMaxX: 3430 },
      { id: 's3_e7', x: 1640, y: 472, w: 40, h: 58, kind: 'sentinel', hp: 3, maxHp: 3, patrolMinX: 1600, patrolMaxX: 1690 },
    ],
  },

  // ---------------------------------------------------------------------------
  // STAGE 4: CITADEL ASCENT
  // ---------------------------------------------------------------------------
  {
    id: 4,
    slug: 'citadel-ascent',
    name: 'Citadel Ascent',
    subtitle: 'Awaken Two Obelisks to Open the Gate',
    width: 3950,
    height: 1020,
    spawn: { x: 140, y: 650 },
    coinTarget: 100,
    requiredSwitches: 2,
    sky: {
      top: '#2458a8',
      mid: '#79a4de',
      horizon: '#ffdca8',
      cloudTint: '#fff5e6',
      castleScale: 1.24,
      castleOffsetY: -12,
      sunX: 0.78,
      sunY: 0.16,
      sunColor: '#ffe099',
      mistColor: 'rgba(255, 224, 184, 0.52)',
    },
    platforms: [
      { id: 's4_p1', x: 40, y: 710, w: 360, h: 190, kind: 'island', hasRuin: true, decorSeed: 14 },
      { id: 's4_cr1', x: 500, y: 645, w: 130, h: 48, kind: 'crumble', decorSeed: 29 },
      { id: 's4_p2', x: 720, y: 570, w: 280, h: 165, kind: 'island', hasArch: true, decorSeed: 38 },
      // Split lower / upper branch for Switch #1
      { id: 's4_sw1', x: 1090, y: 360, w: 260, h: 120, kind: 'pillar', hasRuin: true, decorSeed: 44 },
      { id: 's4_p3', x: 1120, y: 610, w: 360, h: 165, kind: 'island', hasWaterfall: true, waterfallOffset: 0.5, decorSeed: 51 },
      { id: 's4_mv1', x: 1580, y: 540, w: 145, h: 38, kind: 'moving', moveAx: 1570, moveAy: 575, moveBx: 1790, moveBy: 475, moveSpeed: 1.05, movePhase: 0 },
      { id: 's4_p4', x: 1940, y: 515, w: 350, h: 170, kind: 'island', hasRuin: true, hasArch: true, decorSeed: 62 },
      // Crumbling chain up to Switch #2
      { id: 's4_cr2', x: 2380, y: 470, w: 125, h: 48, kind: 'crumble', decorSeed: 73 },
      { id: 's4_sw2', x: 2595, y: 400, w: 290, h: 135, kind: 'island', hasWaterfall: true, waterfallOffset: 0.8, decorSeed: 81 },
      { id: 's4_p5', x: 2985, y: 480, w: 320, h: 165, kind: 'island', hasRuin: true, decorSeed: 89 },
      // Gate & Citadel threshold
      { id: 's4_end', x: 3405, y: 410, w: 430, h: 210, kind: 'citadel', hasArch: true, hasRuin: true, decorSeed: 95 },
    ],
    updrafts: [
      { id: 's4_u1', x: 960, y: 310, w: 135, h: 430, strength: 1.1 },
      { id: 's4_u2', x: 2295, y: 270, w: 120, h: 420, strength: 1.05 },
    ],
    barriers: [
      { id: 's4_bar1', x: 2090, y: 355, w: 26, h: 160, kind: 'dash', cyclePeriod: 2.9, activeOffset: 0.5 },
      { id: 's4_gate', x: 3445, y: 170, w: 36, h: 240, kind: 'gate', openBySwitches: true },
    ],
    mushrooms: [
      { id: 's4_m1', x: 1185, y: 610, w: 66, bouncePower: 800 },
      { id: 's4_m2', x: 3200, y: 480, w: 66, bouncePower: 760 },
    ],
    breakables: [
      { id: 's4_br1', x: 1355, y: 546, w: 54, h: 64, hp: 2 },
      { id: 's4_br2', x: 3060, y: 416, w: 54, h: 64, hp: 2 },
    ],
    coins: [
      ...coinRow('s4_c1', 195, 660, 42, 4),
      ...coinRow('s4_c2', 525, 595, 42, 3),
      ...coinRow('s4_c3', 760, 522, 42, 4),
      ...coinRow('s4_c4', 1125, 312, 42, 4),
      ...coinRow('s4_c5', 1245, 560, 42, 3),
      ...coinRow('s4_c6', 1615, 460, 42, 4),
      ...coinRow('s4_c7', 1985, 468, 42, 4),
      ...coinRow('s4_c8', 2635, 352, 42, 4),
      ...coinRow('s4_c9', 3030, 432, 42, 4),
      ...coinRow('s4_c10', 3510, 362, 42, 4),
      { id: 's4_star1', x: 1210, y: 245, kind: 'star', value: 10 },
      { id: 's4_star2', x: 2740, y: 275, kind: 'star', value: 10 },
      { id: 's4_star3', x: 3340, y: 275, kind: 'star', value: 10 },
      { id: 's4_hp1', x: 2225, y: 465, kind: 'heart', value: 1 },
      { id: 's4_hp2', x: 3175, y: 430, kind: 'heart', value: 1 },
    ],
    chests: [
      { id: 's4_ch1', x: 1410, y: 610, rewardCoins: 18, secret: true },
      { id: 's4_ch2', x: 2815, y: 400, rewardCoins: 16 },
    ],
    obelisks: [
      { id: 's4_switch1', x: 1265, y: 360, kind: 'switch' },
      { id: 's4_cp1', x: 2015, y: 515, kind: 'checkpoint' },
      { id: 's4_switch2', x: 2735, y: 400, kind: 'switch' },
      { id: 's4_portal', x: 3720, y: 410, kind: 'portal' },
    ],
    enemies: [
      { id: 's4_e1', x: 830, y: 512, w: 46, h: 58, kind: 'knight', hp: 3, maxHp: 3, patrolMinX: 745, patrolMaxX: 960 },
      { id: 's4_e2', x: 1295, y: 552, w: 38, h: 42, kind: 'wisp', hp: 2, maxHp: 2, patrolMinX: 1220, patrolMaxX: 1445 },
      { id: 's4_e3', x: 1680, y: 390, w: 42, h: 32, kind: 'bat', hp: 2, maxHp: 2, patrolMinX: 1560, patrolMaxX: 1890 },
      { id: 's4_e4', x: 2150, y: 457, w: 46, h: 58, kind: 'knight', hp: 3, maxHp: 3, patrolMinX: 2105, patrolMaxX: 2255 },
      { id: 's4_e5', x: 2660, y: 295, w: 42, h: 32, kind: 'bat', hp: 2, maxHp: 2, patrolMinX: 2560, patrolMaxX: 2880 },
      { id: 's4_e6', x: 3110, y: 422, w: 46, h: 58, kind: 'knight', hp: 4, maxHp: 4, patrolMinX: 3000, patrolMaxX: 3205 },
      { id: 's4_e7', x: 1380, y: 540, w: 40, h: 58, kind: 'sentinel', hp: 3, maxHp: 3, patrolMinX: 1350, patrolMaxX: 1430 },
      { id: 's4_e8', x: 2800, y: 330, w: 40, h: 58, kind: 'sentinel', hp: 3, maxHp: 3, patrolMinX: 2770, patrolMaxX: 2850 },
    ],
  },

  // ---------------------------------------------------------------------------
  // STAGE 5: THE SACRED TREE CITADEL (BOSS ARENA)
  // ---------------------------------------------------------------------------
  {
    id: 5,
    slug: 'sacred-tree-citadel',
    name: 'The Sacred Tree Citadel',
    subtitle: 'Corrupted Stone Colossus',
    width: 1620,
    height: 920,
    spawn: { x: 240, y: 550 },
    coinTarget: 100,
    isBossStage: true,
    sky: {
      top: '#1b5096',
      mid: '#6a96d4',
      horizon: '#ffe1a8',
      cloudTint: '#fff5e0',
      castleScale: 1.48,
      castleOffsetY: -36,
      sunX: 0.5,
      sunY: 0.14,
      sunColor: '#fff1b5',
      mistColor: 'rgba(255, 229, 179, 0.5)',
    },
    platforms: [
      // Grand arena floor
      { id: 's5_arena', x: 100, y: 610, w: 1420, h: 220, kind: 'citadel', hasArch: true, hasRuin: true, hasWaterfall: true, waterfallOffset: 0.12, decorSeed: 100 },
      // Elevated side ledges for dodging shockwaves & boulders
      { id: 's5_l1', x: 220, y: 445, w: 200, h: 42, kind: 'bridge', decorSeed: 101 },
      { id: 's5_r1', x: 1200, y: 445, w: 200, h: 42, kind: 'bridge', decorSeed: 102 },
      { id: 's5_mid', x: 690, y: 365, w: 240, h: 42, kind: 'bridge', decorSeed: 103 },
    ],
    updrafts: [
      { id: 's5_u1', x: 115, y: 360, w: 95, h: 255, strength: 0.98 },
      { id: 's5_u2', x: 1410, y: 360, w: 95, h: 255, strength: 0.98 },
    ],
    barriers: [],
    mushrooms: [
      { id: 's5_m1', x: 465, y: 610, w: 66, bouncePower: 760 },
      { id: 's5_m2', x: 1090, y: 610, w: 66, bouncePower: 760 },
    ],
    breakables: [],
    coins: [
      ...coinRow('s5_c1', 250, 398, 46, 4),
      ...coinRow('s5_c2', 1230, 398, 46, 4),
      ...coinRow('s5_c3', 735, 318, 50, 4),
      { id: 's5_star1', x: 320, y: 325, kind: 'star', value: 10 },
      { id: 's5_star2', x: 810, y: 245, kind: 'star', value: 10 },
      { id: 's5_star3', x: 1300, y: 325, kind: 'star', value: 10 },
      { id: 's5_hp1', x: 810, y: 315, kind: 'heart', value: 1 },
    ],
    chests: [
      { id: 's5_ch1', x: 145, y: 610, rewardCoins: 25 },
      { id: 's5_ch2', x: 1465, y: 610, rewardCoins: 25 },
    ],
    obelisks: [
      { id: 's5_portal', x: 810, y: 610, kind: 'portal', requiresBoss: true },
    ],
    enemies: [],
    bossSpawn: { x: 1080, y: 455 },
  },
];

export function cloneLevel(levelId: number): LevelDefinition {
  const found = RAW_LEVELS.find((l) => l.id === levelId) || RAW_LEVELS[0];
  const cloned = JSON.parse(JSON.stringify(found)) as LevelDefinition;
  // Initialize runtime fields cleanly
  cloned.platforms.forEach((p) => {
    p.vx = 0;
    p.vy = 0;
    p.crumbleState = 'idle';
    p.crumbleTimer = 0;
    p.originY = p.y;
  });
  cloned.mushrooms.forEach((m) => {
    m.squash = 0;
  });
  cloned.barriers.forEach((b) => {
    b.isOpen = false;
  });
  cloned.obelisks.forEach((o) => {
    o.activated = false;
    o.pulse = 0;
  });
  return cloned;
}
