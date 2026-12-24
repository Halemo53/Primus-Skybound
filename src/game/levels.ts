import type { LevelDefinition, WorldId } from './types';
import { WORLD_INFO, type WorldMeta } from './worlds/helpers';
import { WORLD1_LEVELS } from './worlds/world1';
import { WORLD2_LEVELS } from './worlds/world2';
import { WORLD3_LEVELS } from './worlds/world3';
import { WORLD4_LEVELS } from './worlds/world4';

export { WORLD_INFO, type WorldMeta };

export const WORLD_LEVELS: Record<WorldId, LevelDefinition[]> = {
  1: WORLD1_LEVELS,
  2: WORLD2_LEVELS,
  3: WORLD3_LEVELS,
  4: WORLD4_LEVELS,
};

export const RAW_LEVELS: LevelDefinition[] = [
  ...WORLD1_LEVELS,
  ...WORLD2_LEVELS,
  ...WORLD3_LEVELS,
  ...WORLD4_LEVELS,
];

export function getWorldForStage(stageId: number): WorldMeta {
  const worldId = Math.min(4, Math.max(1, Math.ceil(stageId / 5))) as WorldId;
  return WORLD_INFO.find((w) => w.id === worldId) || WORLD_INFO[0];
}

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
    p.phaseSolid = true;
    p.phaseWarn = 0;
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
