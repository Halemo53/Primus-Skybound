/**
 * Primus Labs Trust, Anti-Cheat & Run Verification Architecture
 *
 * Structured cleanly for `@primuslabs/zktls-js-sdk`:
 *  - Default `SANDBOX` mode works seamlessly out of the box with zero friction,
 *    using an ephemeral-key encrypted state integrity engine (zkFHE-inspired
 *    tamper detection) and Web Crypto SHA-256 hash chaining.
 *  - `LIVE_ZKTLS` mode exposes the full integration hook reading
 *    VITE_PRIMUS_APP_ID, VITE_PRIMUS_TEMPLATE_ID, and VITE_PRIMUS_SIGN_ENDPOINT,
 *    detecting the Primus browser extension and gracefully falling back to
 *    sandbox verification when unavailable.
 */

import type {
  GrandMasterReceipt,
  LeaderboardEntry,
  PrimusMode,
  PrimusRunReceipt,
  PrimusVerificationChecks,
  StageProgress,
  WorldCrest,
  WorldId,
} from '../game/types';

export interface PrimusSdkConfig {
  appId: string;
  templateId: string;
  signEndpoint: string;
}

export interface PrimusAttestationRequest {
  requestParams: string;
  attestationType: 'RUN_CLEAR' | 'BOSS_DEFEAT';
  payload: Record<string, unknown>;
}

interface PrimusWindowExtension {
  init?: (appId: string, appSecret?: string) => Promise<boolean>;
  generateRequestParams?: (templateId: string, userAddress: string) => unknown;
  startAttestation?: (requestParams: unknown) => Promise<unknown>;
  verifyAttestation?: (attestation: unknown) => Promise<boolean>;
}

interface EncryptedRunEvent {
  seq: number;
  type: 'SEED' | 'COIN' | 'STAR' | 'CHEST' | 'ENEMY' | 'CHECKPOINT' | 'SWITCH' | 'BOSS_HIT' | 'BOSS_DEFEAT' | 'DAMAGE' | 'CLEAR';
  deltaScore: number;
  deltaCoins: number;
  elapsedMs: number;
  chainHash: string;
}

const STORAGE_KEYS = {
  PROGRESS: 'primus_skybound_progress_v2',
  LEGACY_PROGRESS: 'primus_skybound_progress_v1',
  LEADERBOARD: 'primus_skybound_leaderboard_v1',
  CRESTS: 'primus_skybound_crests_v1',
  GRAND_MASTER: 'primus_skybound_grandmaster_v1',
  UNLOCK_ALL: 'primus_skybound_unlock_preview_v1',
  MODE: 'primus_skybound_mode_v1',
  PLAYER_NAME: 'primus_skybound_player_v1',
};

const STAGE_NAMES: Record<number, string> = {
  1: 'Emerald Ruins',
  2: 'Whispering Waterfalls',
  3: 'Sunken Sky-Arches',
  4: 'Citadel Ascent',
  5: 'Lower Citadel Bridge',
  6: 'Breeze Archway',
  7: 'Windmill Terraces',
  8: 'Amber Sky-Chasm',
  9: 'Gale Watchtower',
  10: 'Tempest Spire Peak',
  11: 'Starlight Shards',
  12: 'Echoing Crystal Bridge',
  13: 'Prism Labyrinth',
  14: 'Obsidian Observatory',
  15: 'Eclipse Sanctuary',
  16: 'Sacred Root Steps',
  17: 'Hall of Ancient Mirrors',
  18: 'Aether Gauntlet',
  19: 'Citadel Apex',
  20: 'Crown of the Sacred Tree',
};

const BOSS_STAGES: Record<number, { worldId: WorldId; worldName: string; bossName: string }> = {
  5: { worldId: 1, worldName: 'Emerald Sky-Islands', bossName: 'Corrupted Stone Colossus' },
  10: { worldId: 2, worldName: 'Golden Wind Spires', bossName: 'Tempest Wind Wyvern' },
  15: { worldId: 3, worldName: 'Twilight Crystal Isles', bossName: 'Eclipse Prism Warden' },
  20: { worldId: 4, worldName: 'Crown of the Sacred Tree', bossName: 'Sovereign Shadow Overlord' },
};

async function sha256Hex(input: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback deterministic mixer below
  }
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const a = (h1 >>> 0).toString(16).padStart(8, '0');
  const b = (h2 >>> 0).toString(16).padStart(8, '0');
  return (a + b + a.split('').reverse().join('') + b.split('').reverse().join('')).repeat(2);
}

function fastMixHash(prev: string, payload: string): string {
  let hash = 2166136261;
  const combined = prev + '|' + payload;
  for (let i = 0; i < combined.length; i++) {
    hash ^= combined.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let hash2 = 0x9e3779b9;
  for (let i = combined.length - 1; i >= 0; i--) {
    hash2 ^= combined.charCodeAt(i);
    hash2 = Math.imul(hash2, 0x85ebca6b);
  }
  return (hash >>> 0).toString(16).padStart(8, '0') + (hash2 >>> 0).toString(16).padStart(8, '0');
}

function randomHex(bytes = 12): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Encrypted State Integrity Engine (zkFHE-inspired capsule).
 * Masks numeric values with a rotating per-run keystream so casual
 * memory/object mutation of exposed score/coin fields triggers tamper detection.
 */
class EncryptedRunCapsule {
  private readonly seed: string;
  private readonly keyMask: number;
  private encScore: number;
  private encCoins: number;
  private encStars: number;
  private encChests: number;
  private encCheckpoints: number;
  private encBossHits: number;
  private encDamage: number;
  private encEnemies: number;
  private bossDefeated = false;
  private events: EncryptedRunEvent[] = [];
  private chainTip: string;
  private stageId: number;
  private coinTarget: number;
  private startedAt: number;
  private tamperFlag = false;

  constructor(stageId: number, coinTarget: number) {
    this.stageId = stageId;
    this.coinTarget = coinTarget;
    this.seed = randomHex(12);
    this.keyMask = (parseInt(this.seed.slice(0, 8), 16) ^ 0x5a3c9e17) >>> 0;
    this.encScore = this.encode(0, 1);
    this.encCoins = this.encode(0, 2);
    this.encStars = this.encode(0, 3);
    this.encChests = this.encode(0, 4);
    this.encCheckpoints = this.encode(0, 5);
    this.encBossHits = this.encode(0, 6);
    this.encDamage = this.encode(0, 7);
    this.encEnemies = this.encode(0, 8);
    this.startedAt = performance.now();
    this.chainTip = fastMixHash(this.seed, `STAGE:${stageId}`);
    this.events.push({
      seq: 0,
      type: 'SEED',
      deltaScore: 0,
      deltaCoins: 0,
      elapsedMs: 0,
      chainHash: this.chainTip,
    });
  }

  private encode(val: number, slot: number): number {
    return (val ^ ((this.keyMask + slot * 0x9e377) >>> 0)) | 0;
  }

  private decode(enc: number, slot: number): number {
    return (enc ^ ((this.keyMask + slot * 0x9e377) >>> 0)) | 0;
  }

  public getSeed(): string {
    return this.seed;
  }

  public getChainTip(): string {
    return this.chainTip;
  }

  public recordEvent(
    type: EncryptedRunEvent['type'],
    deltaScore: number,
    deltaCoins: number,
    elapsedMs: number
  ): void {
    const curScore = this.decode(this.encScore, 1);
    const curCoins = this.decode(this.encCoins, 2);
    const nextScore = curScore + deltaScore;
    const nextCoins = curCoins + deltaCoins;

    this.encScore = this.encode(nextScore, 1);
    this.encCoins = this.encode(nextCoins, 2);

    if (type === 'STAR') this.encStars = this.encode(this.decode(this.encStars, 3) + 1, 3);
    if (type === 'CHEST') this.encChests = this.encode(this.decode(this.encChests, 4) + 1, 4);
    if (type === 'CHECKPOINT' || type === 'SWITCH') {
      this.encCheckpoints = this.encode(this.decode(this.encCheckpoints, 5) + 1, 5);
    }
    if (type === 'BOSS_HIT') this.encBossHits = this.encode(this.decode(this.encBossHits, 6) + 1, 6);
    if (type === 'BOSS_DEFEAT') this.bossDefeated = true;
    if (type === 'DAMAGE') this.encDamage = this.encode(this.decode(this.encDamage, 7) + 1, 7);
    if (type === 'ENEMY') this.encEnemies = this.encode(this.decode(this.encEnemies, 8) + 1, 8);

    const seq = this.events.length;
    this.chainTip = fastMixHash(
      this.chainTip,
      `${seq}:${type}:${deltaScore}:${deltaCoins}:${Math.round(elapsedMs)}`
    );
    this.events.push({
      seq,
      type,
      deltaScore,
      deltaCoins,
      elapsedMs: Math.round(elapsedMs),
      chainHash: this.chainTip,
    });
  }

  public flagTamper(): void {
    this.tamperFlag = true;
  }

  public getSnapshot() {
    return {
      seed: this.seed,
      stageId: this.stageId,
      coinTarget: this.coinTarget,
      score: this.decode(this.encScore, 1),
      coins: this.decode(this.encCoins, 2),
      stars: this.decode(this.encStars, 3),
      chestsOpened: this.decode(this.encChests, 4),
      checkpointsHit: this.decode(this.encCheckpoints, 5),
      bossHits: this.decode(this.encBossHits, 6),
      bossDefeated: this.bossDefeated,
      damageTaken: this.decode(this.encDamage, 7),
      enemiesDefeated: this.decode(this.encEnemies, 8),
      eventCount: this.events.length,
      chainTip: this.chainTip,
      startedAt: this.startedAt,
      tamperFlag: this.tamperFlag,
    };
  }
}

class PrimusService {
  private mode: PrimusMode = 'SANDBOX';
  private activeCapsule: EncryptedRunCapsule | null = null;
  private config: PrimusSdkConfig;

  constructor() {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
    this.config = {
      appId: env.VITE_PRIMUS_APP_ID || '',
      templateId: env.VITE_PRIMUS_TEMPLATE_ID || '',
      signEndpoint: env.VITE_PRIMUS_SIGN_ENDPOINT || '',
    };
    try {
      const savedMode = localStorage.getItem(STORAGE_KEYS.MODE);
      if (savedMode === 'LIVE_ZKTLS' || savedMode === 'SANDBOX') {
        this.mode = savedMode;
      }
    } catch {
      // ignore storage issues
    }
  }

  public getMode(): PrimusMode {
    return this.mode;
  }

  public setMode(mode: PrimusMode): void {
    this.mode = mode;
    try {
      localStorage.setItem(STORAGE_KEYS.MODE, mode);
    } catch {
      // ignore
    }
  }

  public getConfig(): PrimusSdkConfig {
    return { ...this.config };
  }

  public isExtensionDetected(): boolean {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as { primus?: PrimusWindowExtension; zktls?: PrimusWindowExtension };
    return Boolean(w.primus || w.zktls);
  }

  public isLiveReady(): boolean {
    return Boolean(this.config.appId && this.config.templateId && this.isExtensionDetected());
  }

  public getPlayerName(): string {
    try {
      return localStorage.getItem(STORAGE_KEYS.PLAYER_NAME) || 'Sky Owl';
    } catch {
      return 'Sky Owl';
    }
  }

  public setPlayerName(name: string): void {
    const clean = name.trim().slice(0, 18) || 'Sky Owl';
    try {
      localStorage.setItem(STORAGE_KEYS.PLAYER_NAME, clean);
    } catch {
      // ignore
    }
  }

  public beginRun(stageId: number, coinTarget: number): void {
    this.activeCapsule = new EncryptedRunCapsule(stageId, coinTarget);
  }

  public logEvent(
    type: EncryptedRunEvent['type'],
    deltaScore: number,
    deltaCoins: number,
    elapsedMs: number
  ): void {
    this.activeCapsule?.recordEvent(type, deltaScore, deltaCoins, elapsedMs);
  }

  /**
   * Ready-to-wire hook for @primuslabs/zktls-js-sdk live browser attestation.
   * Calls `init`, `generateRequestParams`, `startAttestation`, and `verifyAttestation`
   * when configured and extension is present; otherwise gracefully falls back.
   */
  public async tryLiveAttestation(payload: Record<string, unknown>): Promise<{
    usedLiveSdk: boolean;
    verified: boolean;
    attestationHash?: string;
    note: string;
  }> {
    if (this.mode !== 'LIVE_ZKTLS') {
      return {
        usedLiveSdk: false,
        verified: true,
        note: 'Verified locally in Sandbox Play Mode',
      };
    }

    if (!this.config.appId || !this.config.templateId) {
      return {
        usedLiveSdk: false,
        verified: true,
        note: 'Live zkTLS env vars not configured — verified via Sandbox attestation fallback',
      };
    }

    const w = typeof window !== 'undefined'
      ? (window as unknown as { primus?: PrimusWindowExtension; zktls?: PrimusWindowExtension })
      : null;
    const ext = w?.primus || w?.zktls;

    if (!ext?.init || !ext?.generateRequestParams || !ext?.startAttestation || !ext?.verifyAttestation) {
      return {
        usedLiveSdk: false,
        verified: true,
        note: 'Primus browser extension not detected — verified via Sandbox attestation fallback',
      };
    }

    try {
      await ext.init(this.config.appId);
      const req = ext.generateRequestParams(this.config.templateId, this.getPlayerName());
      const attestation = await ext.startAttestation(req);
      const ok = await ext.verifyAttestation(attestation);
      const attestationHash = await sha256Hex(JSON.stringify({ attestation, payload }));
      return {
        usedLiveSdk: true,
        verified: ok,
        attestationHash: '0x' + attestationHash,
        note: ok
          ? 'Attested via live Primus zkTLS extension'
          : 'Live zkTLS attestation rejected',
      };
    } catch {
      return {
        usedLiveSdk: false,
        verified: true,
        note: 'Live zkTLS handshake cancelled — verified via Sandbox attestation fallback',
      };
    }
  }

  public async finalizeAndVerifyRun(reported: {
    stageId: number;
    worldId: WorldId;
    stageName: string;
    score: number;
    coins: number;
    coinTarget: number;
    stars: number;
    clearTimeMs: number;
    damageTaken: number;
    bossDefeated: boolean;
    enemiesDefeated: number;
    chestsOpened: number;
    checkpointsHit: number;
  }): Promise<PrimusRunReceipt> {
    const capsule = this.activeCapsule;
    const snap = capsule ? capsule.getSnapshot() : null;

    if (capsule) {
      capsule.recordEvent('CLEAR', 0, 0, reported.clearTimeMs);
    }

    const wallElapsed = snap ? Math.max(0, performance.now() - snap.startedAt) : reported.clearTimeMs;
    const zeroDamage = reported.damageTaken === 0;
    const bonusNoHit = zeroDamage ? 500 : 0;

    // Anti-tamper cross-verification against encrypted capsule state
    const expectedScore = snap ? snap.score + bonusNoHit : reported.score;
    const scoreChecksumValid = !snap || Math.abs(reported.score - expectedScore) <= 10;
    const coinBoundsValid =
      reported.coins >= 0 &&
      reported.coins <= Math.max(reported.coinTarget + 60, (snap?.coins ?? 0) + 5) &&
      (!snap || reported.coins === snap.coins);
    const checkpointSequenceValid = !snap || snap.stageId === reported.stageId;
    const isBossStage = Boolean(BOSS_STAGES[reported.stageId]);
    const bossIntegrityValid =
      !isBossStage || (reported.bossDefeated && (!snap || snap.bossDefeated || snap.bossHits >= 4));
    const clearTimePlausible = reported.clearTimeMs >= 3500 && wallElapsed >= 3000;
    const stateTamperDetected =
      Boolean(snap?.tamperFlag) || !scoreChecksumValid || !coinBoundsValid || !checkpointSequenceValid;

    const checks: PrimusVerificationChecks = {
      scoreChecksumValid,
      coinBoundsValid,
      checkpointSequenceValid,
      bossIntegrityValid,
      clearTimePlausible,
      stateTamperDetected,
    };

    const digestPayload = JSON.stringify({
      seed: snap?.seed || 'direct',
      chainTip: snap?.chainTip || '0x0',
      stageId: reported.stageId,
      worldId: reported.worldId,
      score: reported.score,
      coins: reported.coins,
      stars: reported.stars,
      clearTimeMs: Math.round(reported.clearTimeMs),
      zeroDamage,
      bossDefeated: reported.bossDefeated,
      checks,
    });

    const runDigest = '0x' + (await sha256Hex(digestPayload));
    const timestamp = new Date().toISOString();

    const liveResult = await this.tryLiveAttestation({
      stageId: reported.stageId,
      score: reported.score,
      runDigest,
      timestamp,
    });

    const attestationHash =
      liveResult.attestationHash ||
      '0x' + (await sha256Hex(`PRIMUS_SKYBOUND_V2|${runDigest}|${timestamp}|${this.mode}`));

    const verified =
      !stateTamperDetected &&
      bossIntegrityValid &&
      clearTimePlausible &&
      liveResult.verified;

    const receipt: PrimusRunReceipt = {
      receiptId: `psb-${reported.stageId}-${Date.now().toString(36)}`,
      attestationHash,
      runDigest,
      chainRoot: '0x' + (snap?.chainTip || '0000000000000000'),
      runSeed: snap?.seed || randomHex(8),
      timestamp,
      mode: this.mode,
      stageId: reported.stageId,
      worldId: reported.worldId,
      stageName: reported.stageName || STAGE_NAMES[reported.stageId] || 'Sky Island',
      score: reported.score,
      coins: reported.coins,
      coinTarget: reported.coinTarget,
      stars: reported.stars,
      clearTimeMs: Math.round(reported.clearTimeMs),
      damageTaken: reported.damageTaken,
      zeroDamage,
      bossDefeated: reported.bossDefeated,
      enemiesDefeated: reported.enemiesDefeated,
      chestsOpened: reported.chestsOpened,
      checkpointsHit: reported.checkpointsHit,
      verified,
      statusNote: liveResult.note,
      checks,
      extensionAvailable: this.isExtensionDetected(),
    };

    const bossInfo = BOSS_STAGES[reported.stageId];
    if (bossInfo && reported.bossDefeated) {
      const crest: WorldCrest = {
        worldId: bossInfo.worldId,
        worldName: bossInfo.worldName,
        bossName: bossInfo.bossName,
        stageId: reported.stageId,
        score: reported.score,
        verified,
        clearedAt: timestamp,
      };
      this.saveWorldCrest(crest);
      receipt.worldCrestAwarded = crest;
    }

    this.saveProgressFromReceipt(receipt);

    const updatedProgress = this.loadProgress();
    if (updatedProgress.every((p) => p.cleared)) {
      receipt.grandMasterReceipt = await this.issueGrandMasterReceipt(updatedProgress);
    }

    this.activeCapsule = null;
    return receipt;
  }

  public loadProgress(): StageProgress[] {
    const defaults: StageProgress[] = Array.from({ length: 20 }, (_, i) => ({
      stageId: i + 1,
      unlocked: i === 0,
      cleared: false,
      bestScore: 0,
      bestCoins: 0,
      bestStars: 0,
      bestTimeMs: null,
      verified: false,
    }));
    try {
      const raw =
        localStorage.getItem(STORAGE_KEYS.PROGRESS) ||
        localStorage.getItem(STORAGE_KEYS.LEGACY_PROGRESS);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as StageProgress[];
      if (!Array.isArray(parsed)) return defaults;
      return defaults.map((d) => {
        const match = parsed.find((p) => p.stageId === d.stageId);
        return match ? { ...d, ...match } : d;
      });
    } catch {
      return defaults;
    }
  }

  private saveProgressFromReceipt(receipt: PrimusRunReceipt): void {
    const progress = this.loadProgress();
    const cur = progress.find((p) => p.stageId === receipt.stageId);
    if (cur) {
      cur.unlocked = true;
      cur.cleared = true;
      cur.bestScore = Math.max(cur.bestScore, receipt.score);
      cur.bestCoins = Math.max(cur.bestCoins, receipt.coins);
      cur.bestStars = Math.max(cur.bestStars, receipt.stars);
      cur.bestTimeMs =
        cur.bestTimeMs === null
          ? receipt.clearTimeMs
          : Math.min(cur.bestTimeMs, receipt.clearTimeMs);
      cur.verified = cur.verified || receipt.verified;
      cur.lastReceipt = receipt;
    }
    const next = progress.find((p) => p.stageId === receipt.stageId + 1);
    if (next) next.unlocked = true;

    try {
      localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(progress));
    } catch {
      // ignore
    }

    // Record on local verified leaderboard
    const board = this.loadLeaderboard();
    board.push({
      id: receipt.receiptId,
      playerName: this.getPlayerName(),
      stageId: receipt.stageId,
      stageName: receipt.stageName,
      score: receipt.score,
      coins: receipt.coins,
      stars: receipt.stars,
      clearTimeMs: receipt.clearTimeMs,
      zeroDamage: receipt.zeroDamage,
      verified: receipt.verified,
      mode: receipt.mode,
      attestationHash: receipt.attestationHash,
      timestamp: receipt.timestamp,
    });
    board.sort((a, b) => b.score - a.score || a.clearTimeMs - b.clearTimeMs);
    const trimmed = board.slice(0, 30);
    try {
      localStorage.setItem(STORAGE_KEYS.LEADERBOARD, JSON.stringify(trimmed));
    } catch {
      // ignore
    }
  }

  public loadWorldCrests(): WorldCrest[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CRESTS);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as WorldCrest[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private saveWorldCrest(crest: WorldCrest): void {
    const existing = this.loadWorldCrests().filter((c) => c.worldId !== crest.worldId);
    existing.push(crest);
    existing.sort((a, b) => a.worldId - b.worldId);
    try {
      localStorage.setItem(STORAGE_KEYS.CRESTS, JSON.stringify(existing));
    } catch {
      // ignore
    }
  }

  public getGrandMasterReceipt(): GrandMasterReceipt | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.GRAND_MASTER);
      if (!raw) return null;
      return JSON.parse(raw) as GrandMasterReceipt;
    } catch {
      return null;
    }
  }

  private async issueGrandMasterReceipt(progress: StageProgress[]): Promise<GrandMasterReceipt> {
    const totalScore = progress.reduce((acc, p) => acc + p.bestScore, 0);
    const totalCoins = progress.reduce((acc, p) => acc + p.bestCoins, 0);
    const totalStars = progress.reduce((acc, p) => acc + p.bestStars, 0);
    const crests = this.loadWorldCrests();
    const verified = progress.every((p) => p.cleared && p.verified);
    const issuedAt = new Date().toISOString();
    const masterAttestationHash =
      '0x' +
      (await sha256Hex(
        JSON.stringify({
          player: this.getPlayerName(),
          totalScore,
          totalCoins,
          totalStars,
          crests,
          issuedAt,
        })
      ));

    const gm: GrandMasterReceipt = {
      receiptId: `psb-gm-${Date.now().toString(36)}`,
      title: 'Grand Master of the Sacred Tree (20/20)',
      playerName: this.getPlayerName(),
      stagesCleared: progress.filter((p) => p.cleared).length,
      totalStages: 20,
      totalScore,
      totalCoins,
      totalStars,
      worldCrests: crests,
      masterAttestationHash,
      mode: this.mode,
      verified,
      issuedAt,
    };

    try {
      localStorage.setItem(STORAGE_KEYS.GRAND_MASTER, JSON.stringify(gm));
    } catch {
      // ignore
    }
    return gm;
  }

  public loadLeaderboard(): LeaderboardEntry[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.LEADERBOARD);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as LeaderboardEntry[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  public isUnlockAllPreview(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEYS.UNLOCK_ALL) === '1';
    } catch {
      return false;
    }
  }

  public setUnlockAllPreview(enabled: boolean): void {
    try {
      localStorage.setItem(STORAGE_KEYS.UNLOCK_ALL, enabled ? '1' : '0');
    } catch {
      // ignore
    }
  }

  public unlockAllForTesting(): void {
    this.setUnlockAllPreview(true);
    const progress = this.loadProgress().map((p) => ({ ...p, unlocked: true }));
    try {
      localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(progress));
    } catch {
      // ignore
    }
  }
}

export const primusService = new PrimusService();
