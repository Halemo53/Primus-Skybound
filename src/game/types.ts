export type GameScreen =
  | 'TITLE'
  | 'STAGE_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'VICTORY'
  | 'GAME_OVER';

export type PrimusMode = 'SANDBOX' | 'LIVE_ZKTLS';

export type WorldId = 1 | 2 | 3 | 4;

export type BossType = 'colossus' | 'wyvern' | 'warden' | 'overlord';

export interface Platform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'island' | 'bridge' | 'pillar' | 'crumble' | 'moving' | 'citadel' | 'phase' | 'temple';
  biome?: WorldId;
  hasRuin?: boolean;
  hasArch?: boolean;
  hasWaterfall?: boolean;
  hasWindmill?: boolean;
  hasCrystals?: boolean;
  waterfallOffset?: number;
  decorSeed?: number;
  // Moving platform config
  moveAx?: number;
  moveAy?: number;
  moveBx?: number;
  moveBy?: number;
  moveSpeed?: number;
  movePhase?: number;
  // Timed phase platform config (World 3 & 4)
  phasePeriod?: number;
  phaseOffset?: number;
  phaseDuty?: number;
  // Runtime state for crumble / moving / phase
  vx?: number;
  vy?: number;
  crumbleState?: 'idle' | 'shaking' | 'falling' | 'respawning';
  crumbleTimer?: number;
  originY?: number;
  phaseSolid?: boolean;
  phaseWarn?: number;
}

export interface Updraft {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  strength: number;
  kind?: 'vertical' | 'wind_h' | 'wind_v';
  dirX?: 1 | -1;
}

export interface Barrier {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'dash' | 'gate' | 'prism';
  cyclePeriod?: number; // seconds, 0/undefined means always on until gate opens
  activeOffset?: number;
  openBySwitches?: boolean;
  isOpen?: boolean;
}

export interface Mushroom {
  id: string;
  x: number;
  y: number;
  w: number;
  bouncePower: number;
  kind?: 'mushroom' | 'cloud_pad';
  squash?: number;
}

export interface BreakableBlock {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  kind?: 'stone' | 'crystal';
  broken?: boolean;
  hitFlash?: number;
}

export interface Coin {
  id: string;
  x: number;
  y: number;
  kind: 'coin' | 'star' | 'heart';
  value: number;
  collected?: boolean;
  bobOffset?: number;
}

export interface Chest {
  id: string;
  x: number;
  y: number;
  opened?: boolean;
  rewardCoins: number;
  secret?: boolean;
}

export interface Obelisk {
  id: string;
  x: number;
  y: number;
  kind: 'checkpoint' | 'switch' | 'portal';
  activated?: boolean;
  pulse?: number;
  requiresBoss?: boolean;
}

export interface Enemy {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'wisp' | 'knight' | 'bat' | 'sentinel';
  hp: number;
  maxHp: number;
  patrolMinX: number;
  patrolMaxX: number;
  baseY: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  alive: boolean;
  hitFlash: number;
  attackTimer: number;
  state: 'patrol' | 'telegraph' | 'lunge' | 'hurt';
  animPhase: number;
  chargeRatio?: number;
  swoopStartY?: number;
}

export interface BossState {
  active: boolean;
  defeated: boolean;
  bossType: BossType;
  bossName: string;
  x: number;
  y: number;
  w: number;
  h: number;
  baseY: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  facing: 1 | -1;
  state:
    | 'idle'
    | 'telegraph_slam'
    | 'slam'
    | 'telegraph_boulders'
    | 'boulders'
    | 'telegraph_orbs'
    | 'orbs'
    | 'telegraph_dive'
    | 'dive'
    | 'telegraph_beam'
    | 'beam'
    | 'stunned';
  stateTimer: number;
  attackCount: number;
  hitFlash: number;
  coreExposed: boolean;
  armLift: number;
  shakeOffset: number;
  slamTargetX?: number;
  shockwaveAge?: number;
  diveDir?: 1 | -1;
  beamAngle?: number;
  shieldHp?: number;
}

export interface Projectile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  from: 'player' | 'enemy' | 'boss';
  kind: 'slash' | 'orb' | 'boulder' | 'shockwave' | 'tornado' | 'prism_beam' | 'gust';
  life: number;
  maxLife: number;
  damage: number;
  color?: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'spark' | 'feather' | 'leaf' | 'dust' | 'mist' | 'ring' | 'debris' | 'star';
  rotation?: number;
  vRot?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale?: number;
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpsRemaining: number;
  gliding: boolean;
  dashing: boolean;
  dashTimer: number;
  dashCooldown: number;
  dashDir: 1 | -1;
  attacking: boolean;
  attackTimer: number;
  attackCooldown: number;
  invulnTimer: number;
  hurtTimer: number;
  squashX: number;
  squashY: number;
  runPhase: number;
  blinkTimer: number;
  eyeClosed: boolean;
  afterimages: Array<{ x: number; y: number; facing: 1 | -1; alpha: number }>;
  onPlatformId: string | null;
}

export interface CompanionState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  mood: 'curious' | 'happy' | 'alert' | 'pulse';
  moodTimer: number;
  wingPhase: number;
  trail: Array<{ x: number; y: number; alpha: number }>;
  targetHint?: { x: number; y: number } | null;
}

export interface LevelSkyTheme {
  top: string;
  mid: string;
  horizon: string;
  cloudTint: string;
  castleScale: number;
  castleOffsetY: number;
  sunX: number;
  sunY: number;
  sunColor: string;
  mistColor: string;
  sunLightColor?: string;
  hemiSkyColor?: string;
  hemiGroundColor?: string;
  showStars?: boolean;
  moteColor?: string;
}

export interface LevelDefinition {
  id: number;
  world: WorldId;
  worldName: string;
  slug: string;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  spawn: { x: number; y: number };
  coinTarget: number;
  isBossStage?: boolean;
  bossType?: BossType;
  bossName?: string;
  requiredSwitches?: number;
  sky: LevelSkyTheme;
  platforms: Platform[];
  updrafts: Updraft[];
  barriers: Barrier[];
  mushrooms: Mushroom[];
  breakables: BreakableBlock[];
  coins: Coin[];
  chests: Chest[];
  obelisks: Obelisk[];
  enemies: Omit<Enemy, 'alive' | 'hitFlash' | 'attackTimer' | 'state' | 'animPhase' | 'vx' | 'vy' | 'facing' | 'baseY'>[];
  bossSpawn?: { x: number; y: number };
}

export interface HudSnapshot {
  screen: GameScreen;
  levelId: number;
  worldId: WorldId;
  worldName: string;
  levelName: string;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  coins: number;
  coinTarget: number;
  starsCollected: number;
  score: number;
  elapsedMs: number;
  damageTaken: number;
  enemiesDefeated: number;
  switchesActivated: number;
  switchesRequired: number;
  dashReady: boolean;
  slashReady: boolean;
  gliding: boolean;
  boss: {
    name: string;
    bossType: BossType;
    hp: number;
    maxHp: number;
    phase: number;
    stunned: boolean;
  } | null;
  toastMessage: string | null;
}

export interface PrimusVerificationChecks {
  scoreChecksumValid: boolean;
  coinBoundsValid: boolean;
  checkpointSequenceValid: boolean;
  bossIntegrityValid: boolean;
  clearTimePlausible: boolean;
  stateTamperDetected: boolean;
}

export interface WorldCrest {
  worldId: WorldId;
  worldName: string;
  bossName: string;
  stageId: number;
  score: number;
  verified: boolean;
  clearedAt: string;
}

export interface GrandMasterReceipt {
  receiptId: string;
  title: string;
  playerName: string;
  stagesCleared: number;
  totalStages: number;
  totalScore: number;
  totalCoins: number;
  totalStars: number;
  worldCrests: WorldCrest[];
  masterAttestationHash: string;
  mode: PrimusMode;
  verified: boolean;
  issuedAt: string;
}

export interface PrimusRunReceipt {
  receiptId: string;
  attestationHash: string;
  runDigest: string;
  chainRoot: string;
  runSeed: string;
  timestamp: string;
  mode: PrimusMode;
  stageId: number;
  worldId: WorldId;
  stageName: string;
  score: number;
  coins: number;
  coinTarget: number;
  stars: number;
  clearTimeMs: number;
  damageTaken: number;
  zeroDamage: boolean;
  bossDefeated: boolean;
  enemiesDefeated: number;
  chestsOpened: number;
  checkpointsHit: number;
  verified: boolean;
  statusNote: string;
  checks: PrimusVerificationChecks;
  worldCrestAwarded?: WorldCrest;
  grandMasterReceipt?: GrandMasterReceipt;
  extensionAvailable?: boolean;
}

export interface StageProgress {
  stageId: number;
  unlocked: boolean;
  cleared: boolean;
  bestScore: number;
  bestCoins: number;
  bestStars: number;
  bestTimeMs: number | null;
  verified: boolean;
  lastReceipt?: PrimusRunReceipt;
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  stageId: number;
  stageName: string;
  score: number;
  coins: number;
  stars: number;
  clearTimeMs: number;
  zeroDamage: boolean;
  verified: boolean;
  mode: PrimusMode;
  attestationHash: string;
  timestamp: string;
}

export interface InputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  dashPressed: boolean;
  slashPressed: boolean;
}
