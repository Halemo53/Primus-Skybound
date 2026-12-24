import { soundEngine } from './audio';
import { cloneLevel } from './levels';
import { ThreeRenderer } from './three/ThreeRenderer';
import { primusService } from '../services/primusService';
import type {
  Barrier,
  BossState,
  CompanionState,
  Enemy,
  FloatingText,
  GameScreen,
  HudSnapshot,
  InputState,
  LevelDefinition,
  Particle,
  PlayerState,
  PrimusRunReceipt,
  Projectile,
} from './types';

function aabb(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onStageClear: (receipt: PrimusRunReceipt) => void;
  onGameOver: () => void;
}

const GRAVITY = 1520;
const RUN_SPEED = 325;
const ACCEL_GROUND = 2600;
const ACCEL_AIR = 1750;
const JUMP_VEL = -605;
const DOUBLE_JUMP_VEL = -565;
const GLIDE_MAX_FALL = 128;
const DASH_SPEED = 760;
const DASH_DURATION = 0.185;
const DASH_COOLDOWN = 0.42;
const DASH_STAMINA = 24;
const SLASH_COOLDOWN = 0.34;
const SLASH_STAMINA = 10;

export class PrimusGameEngine {
  private container: HTMLElement;
  private renderer: ThreeRenderer;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private destroyed = false;
  private lastTimestamp = 0;
  private hudEmitTimer = 0;
  private time = 0;
  private hitstopTimer = 0;

  private screen: GameScreen = 'TITLE';
  private level!: LevelDefinition;
  private player!: PlayerState;
  private companion!: CompanionState;
  private boss: BossState | null = null;
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private shakeMag = 0;
  private clearing = false;

  // Run metrics (mirrored into encrypted Primus capsule)
  private coins = 0;
  private starsCollected = 0;
  private score = 0;
  private elapsedMs = 0;
  private damageTaken = 0;
  private enemiesDefeated = 0;
  private chestsOpened = 0;
  private checkpointsHit = 0;
  private switchesActivated = 0;
  private coinStreak = 0;
  private coinStreakTimer = 0;
  private checkpointSpawn = { x: 140, y: 500 };
  private toastMessage: string | null = null;
  private toastTimer = 0;

  private input: InputState = {
    left: false,
    right: false,
    jumpHeld: false,
    jumpPressed: false,
    dashPressed: false,
    slashPressed: false,
  };
  private keys = new Set<string>();
  private touchInput = {
    left: false,
    right: false,
    jumpHeld: false,
  };

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.renderer = new ThreeRenderer(this.container);
    this.loadLevel(1, 'TITLE');
    this.bindEvents();
    this.handleResize();
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = () => {
      if (this.destroyed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.045);

      this.update(dt);
      this.draw();

      this.rafId = this.renderer.scheduleNextFrame(tick);
    };
    this.rafId = this.renderer.scheduleNextFrame(tick);
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      window.clearTimeout(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.dispose();
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen === 'PLAYING') {
      soundEngine.unlock();
    }
    this.emitHud();
  }

  public startLevel(levelId: number): void {
    soundEngine.unlock();
    this.loadLevel(levelId, 'PLAYING');
    this.emitHud();
  }

  public restartLevel(): void {
    soundEngine.unlock();
    this.loadLevel(this.level.id, 'PLAYING');
    this.emitHud();
  }

  public setTouchControl(control: 'left' | 'right' | 'jump', active: boolean): void {
    soundEngine.unlock();
    if (control === 'left') this.touchInput.left = active;
    if (control === 'right') this.touchInput.right = active;
    if (control === 'jump') {
      if (active && !this.touchInput.jumpHeld) {
        this.input.jumpPressed = true;
      }
      this.touchInput.jumpHeld = active;
    }
  }

  public triggerAction(action: 'dash' | 'slash'): void {
    soundEngine.unlock();
    if (this.screen !== 'PLAYING') return;
    if (action === 'dash') this.input.dashPressed = true;
    if (action === 'slash') this.input.slashPressed = true;
  }

  private loadLevel(levelId: number, targetScreen: GameScreen): void {
    this.level = cloneLevel(levelId);
    this.screen = targetScreen;
    this.clearing = false;
    this.shakeMag = 0;
    this.hitstopTimer = 0;

    this.checkpointSpawn = { ...this.level.spawn };
    this.coins = 0;
    this.starsCollected = 0;
    this.score = 0;
    this.elapsedMs = 0;
    this.damageTaken = 0;
    this.enemiesDefeated = 0;
    this.chestsOpened = 0;
    this.checkpointsHit = 0;
    this.switchesActivated = 0;
    this.coinStreak = 0;
    this.coinStreakTimer = 0;
    this.toastMessage = null;
    this.toastTimer = 0;

    this.player = {
      x: this.level.spawn.x,
      y: this.level.spawn.y,
      w: 44,
      h: 50,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: 5,
      maxHp: 5,
      stamina: 100,
      maxStamina: 100,
      grounded: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpsRemaining: 2,
      gliding: false,
      dashing: false,
      dashTimer: 0,
      dashCooldown: 0,
      dashDir: 1,
      attacking: false,
      attackTimer: 0,
      attackCooldown: 0,
      invulnTimer: 0,
      hurtTimer: 0,
      squashX: 1,
      squashY: 1,
      runPhase: 0,
      blinkTimer: 2.2,
      eyeClosed: false,
      afterimages: [],
      onPlatformId: null,
    };

    this.companion = {
      x: this.level.spawn.x - 36,
      y: this.level.spawn.y - 44,
      vx: 0,
      vy: 0,
      mood: 'curious',
      moodTimer: 0,
      wingPhase: 0,
      trail: [],
      targetHint: null,
    };

    this.enemies = this.level.enemies.map((e, i) => ({
      ...e,
      baseY: e.y,
      vx: e.kind === 'knight' ? 80 : e.kind === 'bat' ? 124 : e.kind === 'sentinel' ? 32 : 74,
      vy: 0,
      facing: 1,
      alive: true,
      hitFlash: 0,
      attackTimer: 1.4 + (i % 3) * 0.45,
      state: 'patrol',
      animPhase: i * 1.3,
      chargeRatio: 0,
    }));

    const bossType = this.level.bossType || 'colossus';
    const bossMaxHp =
      bossType === 'overlord' ? 30 : bossType === 'warden' ? 24 : bossType === 'wyvern' ? 22 : 18;
    this.boss =
      this.level.isBossStage && this.level.bossSpawn
        ? {
            active: true,
            defeated: false,
            bossType,
            bossName: this.level.bossName || 'Corrupted Stone Colossus',
            x: this.level.bossSpawn.x,
            y: this.level.bossSpawn.y,
            w: 120,
            h: 155,
            baseY: this.level.bossSpawn.y,
            hp: bossMaxHp,
            maxHp: bossMaxHp,
            phase: 1,
            facing: -1,
            state: 'idle',
            stateTimer: 1.7,
            attackCount: 0,
            hitFlash: 0,
            coreExposed: false,
            armLift: 0,
            shakeOffset: 0,
            shieldHp: bossType === 'warden' ? 3 : 0,
          }
        : null;

    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];

    if (targetScreen === 'PLAYING') {
      this.renderer.syncLevel(this.level);
      primusService.beginRun(this.level.id, this.level.coinTarget);
      if (this.level.isBossStage) {
        this.showToast(`${this.level.bossName || 'Guardian'} — Strike with Sunburst Wing Slash!`);
      } else if ((this.level.requiredSwitches || 0) > 0) {
        this.showToast(`Awaken ${this.level.requiredSwitches} Runic Obelisks to unlock the Gate`);
      } else if (this.level.id === 2) {
        this.showToast('Hold Jump in waterfalls to soar — Dash through cyan barriers!');
      } else if (this.level.id === 6) {
        this.showToast('Golden Wind Spires — Ride wind streams & bounce on Cloud Pads!');
      } else if (this.level.id === 11) {
        this.showToast('Twilight Crystal Isles — Time jumps across pulsing Phase Platforms!');
      } else if (this.level.id === 16) {
        this.showToast('Sacred Tree Citadel — Master winds, phase spans & prism gates!');
      }
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
  }

  private handleResize = (): void => {
    this.renderer.resize();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    soundEngine.unlock();
    const isRepeat = this.keys.has(code);
    this.keys.add(code);

    if (this.screen === 'PLAYING') {
      if (!isRepeat && (code === 'Space' || code === 'KeyW' || code === 'ArrowUp')) {
        this.input.jumpPressed = true;
      }
      if (!isRepeat && (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK')) {
        this.input.dashPressed = true;
      }
      if (!isRepeat && (code === 'KeyJ' || code === 'KeyE' || code === 'KeyX')) {
        this.input.slashPressed = true;
      }
      if (!isRepeat && (code === 'Escape' || code === 'KeyP')) {
        this.screen = 'PAUSED';
        this.emitHud();
      }
      if (!isRepeat && code === 'KeyR') {
        this.restartLevel();
      }
    } else if (this.screen === 'PAUSED' && !isRepeat && (code === 'Escape' || code === 'KeyP')) {
      this.screen = 'PLAYING';
      this.emitHud();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private syncInput(): void {
    this.input.left =
      this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.touchInput.left;
    this.input.right =
      this.keys.has('ArrowRight') || this.keys.has('KeyD') || this.touchInput.right;
    this.input.jumpHeld =
      this.keys.has('Space') ||
      this.keys.has('KeyW') ||
      this.keys.has('ArrowUp') ||
      this.touchInput.jumpHeld;
  }

  private showToast(msg: string, duration = 3.2): void {
    this.toastMessage = msg;
    this.toastTimer = duration;
  }

  private update(dt: number): void {
    this.time += dt;

    if (this.screen === 'TITLE' || this.screen === 'STAGE_SELECT') {
      return;
    }
    if (this.screen !== 'PLAYING') {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.elapsedMs += dt * 1000;
    this.syncInput();

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }
    if (this.coinStreakTimer > 0) {
      this.coinStreakTimer -= dt;
      if (this.coinStreakTimer <= 0) this.coinStreak = 0;
    }
    if (this.shakeMag > 0) {
      this.shakeMag = Math.max(0, this.shakeMag - dt * 28);
    }

    this.updatePlatforms(dt);
    this.updatePlayer(dt);
    this.updateCompanion(dt);
    this.updateEnemies(dt);
    if (this.boss) this.updateBoss(dt);
    this.updateProjectiles(dt);
    this.updateInteractables();
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    // Clear one-shot inputs
    this.input.jumpPressed = false;
    this.input.dashPressed = false;
    this.input.slashPressed = false;

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.055) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updatePlatforms(dt: number): void {
    this.level.platforms.forEach((p) => {
      if (
        p.kind === 'moving' &&
        p.moveAx !== undefined &&
        p.moveAy !== undefined &&
        p.moveBx !== undefined &&
        p.moveBy !== undefined
      ) {
        const oldX = p.x;
        const oldY = p.y;
        const t = (Math.sin(this.time * (p.moveSpeed || 1) + (p.movePhase || 0)) + 1) * 0.5;
        p.x = p.moveAx + (p.moveBx - p.moveAx) * t;
        p.y = p.moveAy + (p.moveBy - p.moveAy) * t;
        p.vx = (p.x - oldX) / dt;
        p.vy = (p.y - oldY) / dt;
      } else if (p.kind === 'crumble') {
        if (p.crumbleState === 'shaking') {
          p.crumbleTimer = (p.crumbleTimer || 0) + dt;
          if (Math.random() < 0.35) {
            this.particles.push({
              x: p.x + Math.random() * p.w,
              y: p.y + p.h,
              vx: (Math.random() - 0.5) * 30,
              vy: 40 + Math.random() * 60,
              size: 4 + Math.random() * 3,
              color: '#c9b38b',
              alpha: 0.9,
              life: 0,
              maxLife: 0.5,
              gravity: 380,
              kind: 'debris',
            });
          }
          if (p.crumbleTimer >= 0.62) {
            p.crumbleState = 'falling';
            p.crumbleTimer = 0;
            soundEngine.playCrumble();
          }
        } else if (p.crumbleState === 'falling') {
          p.crumbleTimer = (p.crumbleTimer || 0) + dt;
          p.vy = (p.vy || 0) + 920 * dt;
          p.y += p.vy * dt;
          if (p.crumbleTimer >= 2.1) {
            p.crumbleState = 'respawning';
            p.crumbleTimer = 0;
            p.y = p.originY ?? p.y;
            p.vy = 0;
          }
        } else if (p.crumbleState === 'respawning') {
          p.crumbleTimer = (p.crumbleTimer || 0) + dt;
          if (p.crumbleTimer >= 0.7) {
            p.crumbleState = 'idle';
            p.crumbleTimer = 0;
          }
        }
      } else if (p.kind === 'phase') {
        const period = p.phasePeriod || 3.6;
        const duty = p.phaseDuty || 0.65;
        const offset = p.phaseOffset || 0;
        const cycle = ((this.time + offset) % period) / period;
        p.phaseSolid = cycle < duty;
        const timeLeft = (duty - cycle) * period;
        p.phaseWarn = p.phaseSolid && timeLeft < 0.6 ? Math.min(1, 1 - timeLeft / 0.6) : 0;
      }
    });

    this.level.mushrooms.forEach((m) => {
      if (m.squash && m.squash > 0) m.squash = Math.max(0, m.squash - dt * 4.5);
    });
  }

  private updatePlayer(dt: number): void {
    const p = this.player;

    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    p.blinkTimer -= dt;
    if (p.blinkTimer <= 0) {
      p.eyeClosed = !p.eyeClosed;
      p.blinkTimer = p.eyeClosed ? 0.13 : 2.8 + Math.random() * 2.2;
    }

    if (p.grounded) {
      p.coyoteTimer = 0.105;
      p.jumpsRemaining = 2;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (this.input.jumpPressed) {
      p.jumpBufferTimer = 0.11;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    if (
      this.input.dashPressed &&
      !p.dashing &&
      p.dashCooldown <= 0 &&
      p.stamina >= DASH_STAMINA
    ) {
      p.dashing = true;
      p.dashTimer = DASH_DURATION;
      p.dashCooldown = DASH_COOLDOWN;
      p.stamina -= DASH_STAMINA;
      p.dashDir = this.input.left ? -1 : this.input.right ? 1 : p.facing;
      p.facing = p.dashDir;
      p.vy = 0;
      p.gliding = false;
      p.squashX = 1.28;
      p.squashY = 0.78;
      soundEngine.playDash();
      this.shakeMag = Math.max(this.shakeMag, 3);
      for (let i = 0; i < 10; i++) {
        this.particles.push({
          x: p.x + p.w / 2,
          y: p.y + p.h / 2 + (Math.random() - 0.5) * 28,
          vx: -p.dashDir * (80 + Math.random() * 140),
          vy: (Math.random() - 0.5) * 60,
          size: 5 + Math.random() * 4,
          color: i % 2 === 0 ? '#78ebff' : '#ffd266',
          alpha: 0.95,
          life: 0,
          maxLife: 0.35,
          gravity: 0,
          kind: 'spark',
        });
      }
    }

    if (
      this.input.slashPressed &&
      p.attackCooldown <= 0 &&
      p.stamina >= SLASH_STAMINA
    ) {
      p.attacking = true;
      p.attackTimer = 0.22;
      p.attackCooldown = SLASH_COOLDOWN;
      p.stamina = Math.max(0, p.stamina - SLASH_STAMINA);
      p.squashX = 1.2;
      p.squashY = 0.88;
      soundEngine.playSlash();

      this.projectiles.push({
        id: `slash_${this.time}_${Math.random()}`,
        x: p.x + (p.facing === 1 ? p.w - 6 : -44),
        y: p.y + 4,
        vx: p.facing * 640,
        vy: 0,
        w: 50,
        h: 46,
        from: 'player',
        kind: 'slash',
        life: 0,
        maxLife: 0.44,
        damage: 1,
      });

      this.spawnFeatherBurst(p.x + p.w / 2 + p.facing * 18, p.y + p.h / 2, 8);
    }

    if (p.attacking) {
      p.attackTimer -= dt;
      if (p.attackTimer <= 0) p.attacking = false;
    }

    if (p.dashing) {
      p.dashTimer -= dt;
      p.vx = p.dashDir * DASH_SPEED;
      p.vy = 0;
      if (p.dashTimer <= 0) {
        p.dashing = false;
        p.vx *= 0.48;
      }
    } else {
      const moveDir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
      if (moveDir !== 0 && p.hurtTimer <= 0.08) {
        p.facing = moveDir as 1 | -1;
        const accel = p.grounded ? ACCEL_GROUND : ACCEL_AIR;
        p.vx += moveDir * accel * dt;
        const cap = p.gliding ? RUN_SPEED * 1.08 : RUN_SPEED;
        if (Math.abs(p.vx) > cap) p.vx = Math.sign(p.vx) * cap;
      } else {
        const friction = p.grounded ? 0.0012 : 0.08;
        p.vx *= Math.pow(friction, dt);
        if (Math.abs(p.vx) < 8) p.vx = 0;
      }

      if (p.jumpBufferTimer > 0) {
        if (p.coyoteTimer > 0) {
          p.vy = JUMP_VEL;
          p.grounded = false;
          p.coyoteTimer = 0;
          p.jumpBufferTimer = 0;
          p.jumpsRemaining = 1;
          p.squashX = 0.84;
          p.squashY = 1.22;
          soundEngine.playJump(false);
          this.spawnDustBurst(p.x + p.w / 2, p.y + p.h, 6);
        } else if (p.jumpsRemaining > 0) {
          p.vy = DOUBLE_JUMP_VEL;
          p.jumpBufferTimer = 0;
          p.jumpsRemaining--;
          p.squashX = 0.86;
          p.squashY = 1.18;
          soundEngine.playJump(true);
          this.spawnFeatherBurst(p.x + p.w / 2, p.y + p.h * 0.6, 8);
        }
      }

      if (!this.input.jumpHeld && p.vy < -210) {
        p.vy *= 0.91;
      }

      const overlappingStreams = this.level.updrafts.filter((u) =>
        aabb(p.x, p.y, p.w, p.h, u.x, u.y, u.w, u.h)
      );
      const horizStream = overlappingStreams.find((u) => u.kind === 'wind_h');
      const vertStream = overlappingStreams.find((u) => u.kind !== 'wind_h');
      const inUpdraft = Boolean(vertStream);

      if (horizStream) {
        const windDir = horizStream.dirX ?? 1;
        const boost = (horizStream.strength || 1.15) * 1050;
        p.vx += windDir * boost * dt;
        const maxWindSpeed = RUN_SPEED * 1.48;
        if (Math.abs(p.vx) > maxWindSpeed) p.vx = Math.sign(p.vx) * maxWindSpeed;
      }

      if (!p.grounded && this.input.jumpHeld && (p.vy > 0 || inUpdraft || Boolean(horizStream)) && p.stamina > 1) {
        p.gliding = true;
        if (!inUpdraft && !horizStream) p.stamina = Math.max(0, p.stamina - 16 * dt);
        if (Math.random() < 0.25) {
          this.particles.push({
            x: p.x + p.w / 2 + (Math.random() - 0.5) * 32,
            y: p.y + p.h * 0.55,
            vx: horizStream ? (horizStream.dirX ?? 1) * 90 : (Math.random() - 0.5) * 30,
            vy: 25,
            size: 5,
            color: '#ffe382',
            alpha: 0.9,
            life: 0,
            maxLife: 0.45,
            gravity: 20,
            kind: 'feather',
          });
        }
      } else {
        p.gliding = false;
      }

      if (vertStream) {
        const mult = vertStream.strength || 1;
        const lift = (p.gliding ? -2350 : -1580) * mult;
        p.vy += (GRAVITY + lift) * dt;
        p.vy = Math.max(p.vy, -480);
      } else if (horizStream && p.gliding) {
        p.vy += GRAVITY * 0.35 * dt;
        if (p.vy > 36) p.vy = 36;
      } else {
        p.vy += GRAVITY * dt;
        if (p.gliding && p.vy > GLIDE_MAX_FALL) p.vy = GLIDE_MAX_FALL;
        else if (p.vy > 980) p.vy = 980;
      }
    }

    if (p.grounded) {
      p.stamina = Math.min(p.maxStamina, p.stamina + 48 * dt);
    } else if (!p.gliding && !p.dashing) {
      p.stamina = Math.min(p.maxStamina, p.stamina + 14 * dt);
    }

    if (p.grounded && p.onPlatformId) {
      const ride = this.level.platforms.find((pl) => pl.id === p.onPlatformId);
      if (ride && ride.kind === 'moving' && ride.vx) p.x += ride.vx * dt;
    }

    p.x += p.vx * dt;
    p.x = Math.max(0, Math.min(this.level.width - p.w, p.x));
    this.resolveHorizontalCollisions();

    const wasGrounded = p.grounded;
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.grounded = false;
    p.onPlatformId = null;

    this.resolveVerticalCollisions(prevBottom);

    if (!wasGrounded && p.grounded) {
      p.squashX = 1.22;
      p.squashY = 0.8;
      this.spawnDustBurst(p.x + p.w / 2, p.y + p.h, 5);
    }

    if (p.grounded && Math.abs(p.vx) > 25) {
      p.runPhase += dt * 15;
    }

    if (p.y > this.level.height + 120) {
      this.damagePlayer(1, -p.facing);
      if (this.player.hp > 0) {
        p.x = this.checkpointSpawn.x;
        p.y = this.checkpointSpawn.y - 24;
        p.vx = 0;
        p.vy = 0;
        p.dashing = false;
        this.spawnFeatherBurst(p.x + p.w / 2, p.y + p.h / 2, 12);
      }
    }
  }

  private resolveHorizontalCollisions(): void {
    const p = this.player;
    for (const b of this.level.barriers) {
      if (b.isOpen || !this.isBarrierActive(b)) continue;
      const isDashPassable = b.kind === 'dash' || b.kind === 'prism';
      if (isDashPassable && p.dashing) continue;
      if (aabb(p.x, p.y, p.w, p.h, b.x, b.y, b.w, b.h)) {
        if (p.vx > 0) p.x = b.x - p.w;
        else if (p.vx < 0) p.x = b.x + b.w;
        p.vx = 0;
        if (isDashPassable && !p.dashing) {
          this.damagePlayer(1, p.x < b.x ? -1 : 1);
        }
      }
    }

    for (const br of this.level.breakables) {
      if (br.broken) continue;
      if (aabb(p.x, p.y, p.w, p.h, br.x, br.y, br.w, br.h)) {
        if (p.vx > 0) p.x = br.x - p.w;
        else if (p.vx < 0) p.x = br.x + br.w;
        p.vx = 0;
      }
    }
  }

  private resolveVerticalCollisions(prevBottom: number): void {
    const p = this.player;
    for (const pl of this.level.platforms) {
      if (pl.kind === 'crumble' && (pl.crumbleState === 'falling' || pl.crumbleState === 'respawning')) continue;
      if (pl.kind === 'phase' && pl.phaseSolid === false) continue;
      const overlapX = p.x + p.w - 6 > pl.x && p.x + 6 < pl.x + pl.w;
      if (overlapX && p.vy >= 0 && prevBottom <= pl.y + 18 && p.y + p.h >= pl.y) {
        p.y = pl.y - p.h;
        p.vy = 0;
        p.grounded = true;
        p.onPlatformId = pl.id;
        if (pl.kind === 'crumble' && pl.crumbleState === 'idle') {
          pl.crumbleState = 'shaking';
          pl.crumbleTimer = 0;
        }
      }
    }

    for (const br of this.level.breakables) {
      if (br.broken) continue;
      const overlapX = p.x + p.w - 4 > br.x && p.x + 4 < br.x + br.w;
      if (overlapX && p.vy >= 0 && prevBottom <= br.y + 16 && p.y + p.h >= br.y) {
        p.y = br.y - p.h;
        p.vy = 0;
        p.grounded = true;
      }
    }
  }

  private isBarrierActive(b: Barrier): boolean {
    if (b.isOpen) return false;
    if (b.kind === 'gate') return true;
    if (!b.cyclePeriod) return true;
    const cycle = ((this.time + (b.activeOffset || 0)) % b.cyclePeriod) / b.cyclePeriod;
    return cycle < 0.68;
  }

  private updateCompanion(dt: number): void {
    const c = this.companion;
    const p = this.player;
    c.wingPhase += dt * (p.gliding ? 28 : 19);

    if (c.moodTimer > 0) {
      c.moodTimer -= dt;
      if (c.moodTimer <= 0) c.mood = 'curious';
    }

    const nearObelisk = this.level.obelisks.some(
      (o) => !o.activated && Math.hypot(o.x - p.x, o.y - p.y) < 220
    );
    const nearChest = this.level.chests.some(
      (ch) => !ch.opened && Math.hypot(ch.x - p.x, ch.y - p.y) < 200
    );
    if ((nearObelisk || nearChest) && c.mood === 'curious') c.mood = 'pulse';
    else if (!nearObelisk && !nearChest && c.mood === 'pulse') c.mood = 'curious';

    const targetX = p.x + p.w / 2 - p.facing * 44;
    const targetY = p.y - 22 + Math.sin(this.time * 3.4) * 10;
    c.x += (targetX - c.x) * Math.min(1, dt * 6.5);
    c.y += (targetY - c.y) * Math.min(1, dt * 6.5);

    if (Math.random() < 0.25) {
      this.particles.push({
        x: c.x + (Math.random() - 0.5) * 10,
        y: c.y + 4,
        vx: -p.vx * 0.1,
        vy: 15,
        size: 3.5,
        color: '#ffe073',
        alpha: 0.72,
        life: 0,
        maxLife: 0.35,
        gravity: 0,
        kind: 'spark',
      });
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.hitFlash = Math.max(0, e.hitFlash - dt);

      const dx = p.x + p.w / 2 - (e.x + e.w / 2);
      const dy = p.y + p.h / 2 - (e.y + e.h / 2);

      if (e.kind === 'wisp') {
        if (e.state === 'patrol') {
          e.x += e.vx * dt;
          e.y = e.baseY + Math.sin(this.time * 3.2 + e.animPhase) * 10;
          if (e.x <= e.patrolMinX) {
            e.x = e.patrolMinX;
            e.vx = Math.abs(e.vx);
          } else if (e.x + e.w >= e.patrolMaxX) {
            e.x = e.patrolMaxX - e.w;
            e.vx = -Math.abs(e.vx);
          }
          e.facing = e.vx >= 0 ? 1 : -1;
          e.chargeRatio = 0;
          if (Math.abs(dx) < 175 && Math.abs(dy) < 85) {
            e.state = 'telegraph';
            e.attackTimer = 0.42;
            e.facing = dx >= 0 ? 1 : -1;
          }
        } else if (e.state === 'telegraph') {
          e.attackTimer -= dt;
          e.chargeRatio = 1 - Math.max(0, e.attackTimer / 0.42);
          if (e.attackTimer <= 0) {
            e.state = 'lunge';
            e.attackTimer = 0.38;
            e.chargeRatio = 1;
          }
        } else if (e.state === 'lunge') {
          e.x += e.facing * 210 * dt;
          e.x = Math.max(e.patrolMinX, Math.min(e.patrolMaxX - e.w, e.x));
          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            e.state = 'patrol';
            e.vx = e.facing * 74;
            e.chargeRatio = 0;
          }
        }
      } else if (e.kind === 'bat') {
        if (e.state === 'patrol') {
          e.x += e.vx * dt;
          e.y = e.baseY + Math.sin(this.time * 4.5 + e.animPhase) * 20;
          if (e.x <= e.patrolMinX) {
            e.x = e.patrolMinX;
            e.vx = Math.abs(e.vx);
          } else if (e.x + e.w >= e.patrolMaxX) {
            e.x = e.patrolMaxX - e.w;
            e.vx = -Math.abs(e.vx);
          }
          e.facing = e.vx >= 0 ? 1 : -1;
          e.chargeRatio = 0;
          if (Math.abs(dx) < 210 && dy > 15 && dy < 185) {
            e.state = 'telegraph';
            e.attackTimer = 0.45;
            e.facing = dx >= 0 ? 1 : -1;
            soundEngine.playScreech();
          }
        } else if (e.state === 'telegraph') {
          e.attackTimer -= dt;
          e.chargeRatio = 1 - Math.max(0, e.attackTimer / 0.45);
          if (e.attackTimer <= 0) {
            e.state = 'lunge';
            e.attackTimer = 0.68;
            e.swoopStartY = e.y;
            e.chargeRatio = 0;
          }
        } else if (e.state === 'lunge') {
          e.attackTimer -= dt;
          const progress = 1 - Math.max(0, e.attackTimer / 0.68);
          e.x += e.facing * 245 * dt;
          e.x = Math.max(e.patrolMinX, Math.min(e.patrolMaxX - e.w, e.x));
          const arcDip = Math.sin(progress * Math.PI) * 95;
          e.y = (e.swoopStartY ?? e.baseY) + arcDip;
          if (e.attackTimer <= 0) {
            e.state = 'patrol';
            e.y = e.baseY;
            e.vx = e.facing * 124;
          }
        }
      } else if (e.kind === 'sentinel') {
        e.y = e.baseY + Math.sin(this.time * 2.5 + e.animPhase) * 8;
        e.facing = dx >= 0 ? 1 : -1;
        if (e.state === 'patrol') {
          e.x += e.vx * dt;
          if (e.x <= e.patrolMinX) {
            e.x = e.patrolMinX;
            e.vx = Math.abs(e.vx);
          } else if (e.x + e.w >= e.patrolMaxX) {
            e.x = e.patrolMaxX - e.w;
            e.vx = -Math.abs(e.vx);
          }
          e.chargeRatio = 0;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0 && Math.abs(dx) < 440 && Math.abs(dy) < 220) {
            e.state = 'telegraph';
            e.attackTimer = 0.8;
            soundEngine.playSentinelCharge();
          }
        } else if (e.state === 'telegraph') {
          e.attackTimer -= dt;
          e.chargeRatio = 1 - Math.max(0, e.attackTimer / 0.8);
          if (e.attackTimer <= 0) {
            const ang = Math.atan2(dy, dx);
            this.projectiles.push({
              id: `sorb_${e.id}_${this.time}`,
              x: e.x + e.w / 2 - 11,
              y: e.y + e.h * 0.4,
              vx: Math.cos(ang) * 265,
              vy: Math.sin(ang) * 265,
              w: 22,
              h: 22,
              from: 'enemy',
              kind: 'orb',
              life: 0,
              maxLife: 2.8,
              damage: 1,
            });
            e.state = 'patrol';
            e.attackTimer = 2.3;
            e.chargeRatio = 0;
          }
        }
      } else {
        // Corrupted Moss Golem ('knight')
        if (e.state === 'patrol') {
          e.x += e.vx * dt;
          if (e.x <= e.patrolMinX) {
            e.x = e.patrolMinX;
            e.vx = Math.abs(e.vx);
          } else if (e.x + e.w >= e.patrolMaxX) {
            e.x = e.patrolMaxX - e.w;
            e.vx = -Math.abs(e.vx);
          }
          e.facing = e.vx >= 0 ? 1 : -1;
          e.chargeRatio = 0;
          if (Math.abs(dx) < 165 && Math.abs(dy) < 70) {
            e.state = 'telegraph';
            e.attackTimer = 0.58;
            e.facing = dx >= 0 ? 1 : -1;
          }
        } else if (e.state === 'telegraph') {
          e.attackTimer -= dt;
          e.chargeRatio = 1 - Math.max(0, e.attackTimer / 0.58);
          if (e.attackTimer <= 0) {
            e.state = 'lunge';
            e.attackTimer = 0.36;
            e.chargeRatio = 0;
            this.spawnDustBurst(e.x + e.w / 2, e.y + e.h, 8);
          }
        } else if (e.state === 'lunge') {
          e.x += e.facing * 230 * dt;
          e.x = Math.max(e.patrolMinX, Math.min(e.patrolMaxX - e.w, e.x));
          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            e.state = 'patrol';
            e.vx = e.facing * 80;
          }
        }
      }

      if (aabb(p.x + 5, p.y + 5, p.w - 10, p.h - 10, e.x + 4, e.y + 4, e.w - 8, e.h - 8)) {
        if (p.vy > 80 && p.y + p.h - p.vy * dt < e.y + 22) {
          p.vy = -520;
          p.jumpsRemaining = 1;
          this.damageEnemy(e, 1, p.facing);
        } else if (!p.dashing) {
          this.damagePlayer(1, p.x < e.x ? -1 : 1);
        }
      }
    }
  }

  private damageEnemy(e: Enemy, dmg: number, knockDir = 1): void {
    e.hp -= dmg;
    e.hitFlash = 0.18;
    // Directional knockback clamped within patrol area
    e.x = Math.max(e.patrolMinX, Math.min(e.patrolMaxX - e.w, e.x + knockDir * 14));
    soundEngine.playHit(e.hp <= 0);
    this.shakeMag = Math.max(this.shakeMag, e.hp <= 0 ? 6.5 : 3.8);
    this.hitstopTimer = e.hp <= 0 ? 0.044 : 0.038;

    this.floatingTexts.push({
      x: e.x + e.w / 2,
      y: e.y - 12,
      vy: -58,
      text: e.hp <= 0 ? 'PURIFIED!' : `-${dmg}`,
      color: e.hp <= 0 ? '#8cffb8' : '#ffd866',
      life: 0,
      maxLife: e.hp <= 0 ? 0.9 : 0.65,
      scale: e.hp <= 0 ? 1.25 : 1.0,
    });

    if (e.hp <= 0) {
      e.alive = false;
      this.enemiesDefeated++;
      this.score += 120;
      primusService.logEvent('ENEMY', 120, 0, this.elapsedMs);
      soundEngine.playPurify();
      // Purification burst: swirling golden light sparkles & floating feathers
      this.spawnStarBurst(e.x + e.w / 2, e.y + e.h / 2, '#ffe878', 18);
      this.spawnFeatherBurst(e.x + e.w / 2, e.y + e.h / 2, 10);
      this.companion.mood = 'happy';
      this.companion.moodTimer = 1.2;
    }
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b || !b.active || b.defeated) return;
    b.hitFlash = Math.max(0, b.hitFlash - dt);
    if (b.shockwaveAge !== undefined) {
      b.shockwaveAge += dt;
      if (b.shockwaveAge > 0.85) b.shockwaveAge = undefined;
    }

    if (b.hp <= b.maxHp * 0.6) b.phase = 2;
    if (b.hp <= Math.ceil(b.maxHp * 0.28)) b.phase = 3;

    b.stateTimer -= dt;
    b.facing = this.player.x < b.x + b.w / 2 ? -1 : 1;

    const minArenaX = 280;
    const maxArenaX = Math.max(1140, this.level.width - 420);

    if (b.state === 'idle') {
      b.coreExposed = false;
      b.slamTargetX = undefined;
      b.armLift = Math.max(0, b.armLift - dt * 3);

      // Horizontal & vertical hovering patrol tailored to boss archetype
      const speed = b.bossType === 'wyvern' ? 120 + b.phase * 25 : 48 + b.phase * 14;
      b.x += Math.sin(this.time * (b.phase >= 2 ? 1.15 : 0.82)) * speed * dt;
      b.x = Math.max(minArenaX, Math.min(maxArenaX, b.x));

      if (b.bossType === 'wyvern' || b.bossType === 'warden') {
        b.y = b.baseY + Math.sin(this.time * 2.2) * 42;
      }

      if (b.stateTimer <= 0) {
        b.attackCount++;
        const roll = b.attackCount % 3;
        if (b.bossType === 'wyvern') {
          if (roll === 1) {
            b.state = 'telegraph_dive';
            b.stateTimer = 0.72;
            b.slamTargetX = this.player.x + this.player.w / 2;
            b.diveDir = b.facing;
            soundEngine.playWindGust();
          } else if (roll === 2) {
            b.state = 'telegraph_orbs';
            b.stateTimer = 0.56;
          } else {
            b.state = 'telegraph_boulders';
            b.stateTimer = 0.65;
          }
        } else if (b.bossType === 'warden') {
          if (roll === 1) {
            b.state = 'telegraph_beam';
            b.stateTimer = 0.76;
            b.beamAngle = -0.35;
            soundEngine.playPrismBeam();
          } else {
            b.state = 'telegraph_orbs';
            b.stateTimer = 0.55;
          }
        } else if (b.bossType === 'overlord') {
          if (roll === 1) {
            b.state = 'telegraph_slam';
            b.stateTimer = 0.72;
            b.slamTargetX = b.x + b.w / 2;
          } else if (roll === 2) {
            b.state = 'telegraph_beam';
            b.stateTimer = 0.68;
            b.beamAngle = -0.3;
            soundEngine.playPrismBeam();
          } else {
            b.state = 'telegraph_boulders';
            b.stateTimer = 0.64;
          }
        } else {
          // Stone Colossus
          if (roll === 1) {
            b.state = 'telegraph_slam';
            b.stateTimer = b.phase >= 2 ? 0.72 : 0.88;
            b.slamTargetX = b.x + b.w / 2;
          } else if (roll === 2) {
            b.state = 'telegraph_orbs';
            b.stateTimer = b.phase >= 2 ? 0.58 : 0.72;
          } else {
            b.state = 'telegraph_boulders';
            b.stateTimer = b.phase >= 2 ? 0.62 : 0.76;
          }
        }
      }
    } else if (b.state === 'telegraph_slam') {
      b.armLift = Math.min(1, b.armLift + dt * 2.4);
      b.slamTargetX = b.x + b.w / 2;
      if (b.stateTimer <= 0) {
        b.state = 'slam';
        b.armLift = 0;
        b.stateTimer = 0.5;
        b.shockwaveAge = 0.01;
        soundEngine.playBossSlam();
        this.shakeMag = 15;
        [-1, 1].forEach((dir) => {
          this.projectiles.push({
            id: `sw_${this.time}_${dir}`,
            x: b.x + b.w / 2 + dir * 48,
            y: 568,
            vx: dir * (285 + b.phase * 50),
            vy: 0,
            w: 38,
            h: 44,
            from: 'boss',
            kind: 'shockwave',
            life: 0,
            maxLife: 2.3,
            damage: 1,
          });
        });
        this.spawnDustBurst(b.x + b.w / 2, 608, 20);
      }
    } else if (b.state === 'slam') {
      if (b.stateTimer <= 0) {
        b.state = 'stunned';
        b.slamTargetX = undefined;
        b.coreExposed = true;
        b.stateTimer = 2.4;
        this.showToast('Core exposed — strike with Sunburst Wing Slash!', 2.2);
      }
    } else if (b.state === 'telegraph_dive') {
      b.y += (240 - b.y) * Math.min(1, dt * 4);
      if (b.stateTimer <= 0) {
        b.state = 'dive';
        b.stateTimer = 0.85;
        soundEngine.playWindGust();
      }
    } else if (b.state === 'dive') {
      const dir = b.diveDir ?? b.facing;
      b.x += dir * (360 + b.phase * 45) * dt;
      b.x = Math.max(220, Math.min(maxArenaX + 120, b.x));
      b.y += (455 - b.y) * Math.min(1, dt * 5.2);
      if (b.stateTimer <= 0) {
        b.shockwaveAge = 0.01;
        this.shakeMag = 11;
        [-1, 1].forEach((td) => {
          this.projectiles.push({
            id: `tor_${this.time}_${td}`,
            x: b.x + b.w / 2 + td * 44,
            y: 556,
            vx: td * (250 + b.phase * 38),
            vy: 0,
            w: 40,
            h: 54,
            from: 'boss',
            kind: 'tornado',
            life: 0,
            maxLife: 2.4,
            damage: 1,
          });
        });
        b.state = 'stunned';
        b.slamTargetX = undefined;
        b.coreExposed = true;
        b.stateTimer = 2.45;
        this.showToast('Wyvern perched! Strike while its crest is exposed!', 2.1);
      }
    } else if (b.state === 'telegraph_beam') {
      b.beamAngle = -0.35;
      if (b.stateTimer <= 0) {
        b.state = 'beam';
        b.stateTimer = 1.45;
        soundEngine.playPrismBeam();
      }
    } else if (b.state === 'beam') {
      const sweep = (1 - Math.max(0, b.stateTimer / 1.45)) * 0.7 - 0.35;
      b.beamAngle = sweep;
      // Periodically emit fast prism bolts along the beam sweep
      if (Math.floor(b.stateTimer * 8) !== Math.floor((b.stateTimer + dt) * 8)) {
        [-0.38 + sweep, 0.38 + sweep].forEach((ang, idx) => {
          this.projectiles.push({
            id: `pbm_${this.time}_${idx}`,
            x: b.x + b.w / 2 - 12,
            y: b.y + 68,
            vx: Math.sin(ang) * 320,
            vy: Math.cos(ang) * 320,
            w: 24,
            h: 24,
            from: 'boss',
            kind: 'prism_beam',
            life: 0,
            maxLife: 2.1,
            damage: 1,
          });
        });
      }
      if (b.stateTimer <= 0) {
        b.state = 'stunned';
        b.coreExposed = true;
        b.stateTimer = 2.35;
        this.showToast('Prism Core exposed — strike now!', 2.0);
      }
    } else if (b.state === 'telegraph_orbs') {
      b.armLift = 0.5 + Math.sin(this.time * 18) * 0.15;
      if (b.stateTimer <= 0) {
        b.state = 'orbs';
        b.stateTimer = 0.55;
        const count = b.phase >= 2 ? 5 : 3;
        for (let i = 0; i < count; i++) {
          const angle =
            Math.atan2(
              this.player.y + 18 - (b.y + 72),
              this.player.x + 22 - (b.x + b.w / 2)
            ) +
            (i - (count - 1) / 2) * 0.24;
          const speed = 260 + b.phase * 38;
          this.projectiles.push({
            id: `orb_${this.time}_${i}`,
            x: b.x + b.w / 2 - 12,
            y: b.y + 62,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            w: 24,
            h: 24,
            from: 'boss',
            kind: b.bossType === 'wyvern' ? 'gust' : 'orb',
            life: 0,
            maxLife: 3.2,
            damage: 1,
            color: b.bossType === 'overlord' ? '#ff5992' : '#d166ff',
          });
        }
        if (b.bossType === 'wyvern') soundEngine.playWindGust();
        else soundEngine.playHit(false);
      }
    } else if (b.state === 'orbs') {
      if (b.stateTimer <= 0) {
        b.state = 'idle';
        b.stateTimer = Math.max(0.75, 1.4 - b.phase * 0.22);
      }
    } else if (b.state === 'telegraph_boulders') {
      b.armLift = 0.9;
      if (b.stateTimer <= 0) {
        b.state = 'boulders';
        b.stateTimer = 0.9;
        soundEngine.playBossSlam();
        this.shakeMag = 8;
        const drops = 3 + b.phase;
        for (let i = 0; i < drops; i++) {
          const bx = 240 + (i / Math.max(1, drops - 1)) * 1140 + (Math.random() - 0.5) * 90;
          this.projectiles.push({
            id: `bld_${this.time}_${i}`,
            x: bx,
            y: -40 - i * 90,
            vx: 0,
            vy: 310 + b.phase * 48,
            w: 38,
            h: 38,
            from: 'boss',
            kind: 'boulder',
            life: 0,
            maxLife: 3.4,
            damage: 1,
          });
        }
      }
    } else if (b.state === 'boulders') {
      if (b.stateTimer <= 0) {
        b.state = 'stunned';
        b.coreExposed = true;
        b.stateTimer = 2.6;
        this.showToast(`${b.bossName} staggered — attack now!`, 2.2);
      }
    } else if (b.state === 'stunned') {
      b.armLift = 0;
      b.coreExposed = true;
      if (b.stateTimer <= 0) {
        b.coreExposed = false;
        b.state = 'idle';
        b.y = b.baseY;
        b.stateTimer = Math.max(0.7, 1.3 - b.phase * 0.2);
        if (b.bossType === 'warden') {
          b.shieldHp = b.phase >= 2 ? 3 : 2;
        }
      }
    }

    if (
      !this.player.dashing &&
      aabb(
        this.player.x + 8,
        this.player.y + 8,
        this.player.w - 16,
        this.player.h - 16,
        b.x + 18,
        b.y + 18,
        b.w - 36,
        b.h - 24
      )
    ) {
      this.damagePlayer(1, this.player.x < b.x + b.w / 2 ? -1 : 1);
    }
  }

  private damageBoss(dmg: number): void {
    const b = this.boss;
    if (!b || b.defeated) return;

    if (b.bossType === 'warden' && (b.shieldHp ?? 0) > 0 && !b.coreExposed) {
      b.shieldHp = Math.max(0, (b.shieldHp ?? 1) - 1);
      b.hitFlash = 0.16;
      soundEngine.playHit(b.shieldHp === 0);
      this.shakeMag = Math.max(this.shakeMag, 5);
      this.floatingTexts.push({
        x: b.x + b.w / 2,
        y: b.y + 18,
        vy: -55,
        text: b.shieldHp === 0 ? 'SHIELD SHATTERED!' : 'SHIELD HIT!',
        color: '#80f5ff',
        life: 0,
        maxLife: 0.72,
        scale: 1.15,
      });
      if (b.shieldHp === 0) {
        b.coreExposed = true;
        b.state = 'stunned';
        b.stateTimer = 2.6;
        this.showToast('Crystal Shield shattered — strike the Warden Core!', 2.2);
      }
      return;
    }

    const actual = b.coreExposed ? dmg * 2 : dmg;
    b.hp = Math.max(0, b.hp - actual);
    b.hitFlash = 0.2;
    soundEngine.playHit(b.hp <= 0 || b.coreExposed);
    this.shakeMag = Math.max(this.shakeMag, b.coreExposed ? 7.5 : 4);
    this.hitstopTimer = b.coreExposed ? 0.045 : 0.036;
    this.score += actual * 80;
    primusService.logEvent('BOSS_HIT', actual * 80, 0, this.elapsedMs);

    this.floatingTexts.push({
      x: b.x + b.w / 2 + (Math.random() - 0.5) * 26,
      y: b.y + 20,
      vy: -65,
      text: b.coreExposed ? 'CRIT -2!' : `-${actual}`,
      color: b.coreExposed ? '#ffe866' : '#ffb84d',
      life: 0,
      maxLife: 0.78,
      scale: b.coreExposed ? 1.45 : 1.05,
    });

    if (b.hp <= 0) {
      b.defeated = true;
      this.score += b.bossType === 'overlord' ? 2000 : 1000;
      primusService.logEvent('BOSS_DEFEAT', b.bossType === 'overlord' ? 2000 : 1000, 0, this.elapsedMs);
      soundEngine.playObelisk();
      soundEngine.playPurify();
      this.shakeMag = 16;
      this.spawnStarBurst(b.x + b.w / 2, b.y + b.h / 2, '#ffe066', 48);
      this.spawnFeatherBurst(b.x + b.w / 2, b.y + b.h / 2, 18);
      const victoryToast =
        b.bossType === 'overlord'
          ? 'Sovereign Shadow Overlord purified! Enter the Golden Crown Portal!'
          : `${b.bossName} purified! Enter the awakened Runic Portal!`;
      this.showToast(victoryToast, 4.2);
      this.companion.mood = 'happy';
      this.companion.moodTimer = 4;
    }
  }

  private updateProjectiles(dt: number): void {
    const next: Projectile[] = [];
    for (const pr of this.projectiles) {
      pr.life += dt;
      if (pr.life >= pr.maxLife) continue;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      let alive = true;
      if (pr.from === 'player') {
        for (const br of this.level.breakables) {
          if (br.broken) continue;
          if (aabb(pr.x, pr.y, pr.w, pr.h, br.x, br.y, br.w, br.h)) {
            br.hp -= pr.damage;
            soundEngine.playHit(br.hp <= 0);
            if (br.hp <= 0) {
              br.broken = true;
              this.score += 50;
              primusService.logEvent('ENEMY', 50, 0, this.elapsedMs);
              this.spawnDustBurst(br.x + br.w / 2, br.y + br.h / 2, 12);
            }
            alive = false;
            break;
          }
        }
        for (const o of this.level.obelisks) {
          if (o.kind === 'switch' && !o.activated) {
            if (aabb(pr.x, pr.y, pr.w, pr.h, o.x - 28, o.y - 125, 56, 125)) {
              this.activateObelisk(o);
              alive = false;
              break;
            }
          }
        }
        if (alive) {
          for (const e of this.enemies) {
            if (!e.alive) continue;
            if (aabb(pr.x, pr.y, pr.w, pr.h, e.x, e.y, e.w, e.h)) {
              this.damageEnemy(e, pr.damage, pr.vx >= 0 ? 1 : -1);
              alive = false;
              break;
            }
          }
        }
        if (alive && this.boss && !this.boss.defeated) {
          if (aabb(pr.x, pr.y, pr.w, pr.h, this.boss.x + 10, this.boss.y + 10, this.boss.w - 20, this.boss.h - 20)) {
            this.damageBoss(pr.damage);
            alive = false;
          }
        }
      } else {
        if (pr.kind === 'boulder' && pr.y + pr.h >= 612) {
          this.spawnDustBurst(pr.x + pr.w / 2, 610, 8);
          alive = false;
        } else if (
          !this.player.dashing &&
          aabb(pr.x + 4, pr.y + 4, pr.w - 8, pr.h - 8, this.player.x + 6, this.player.y + 6, this.player.w - 12, this.player.h - 12)
        ) {
          this.damagePlayer(pr.damage, pr.vx >= 0 ? 1 : -1);
          alive = false;
        }
      }

      if (alive) next.push(pr);
    }
    this.projectiles = next;
  }

  private updateInteractables(): void {
    const p = this.player;

    for (const m of this.level.mushrooms) {
      if (
        p.vy >= 0 &&
        aabb(p.x + 4, p.y + p.h - 16, p.w - 8, 18, m.x - 6, m.y - 44, m.w + 12, 34)
      ) {
        p.vy = -m.bouncePower;
        p.grounded = false;
        p.jumpsRemaining = 1;
        p.squashX = 0.78;
        p.squashY = 1.28;
        m.squash = 1;
        soundEngine.playBounce();
        this.spawnStarBurst(m.x + m.w / 2, m.y - 36, '#fff0ad', 10);
      }
    }

    for (const c of this.level.coins) {
      if (c.collected) continue;
      if (Math.hypot(p.x + p.w / 2 - c.x, p.y + p.h / 2 - c.y) < 34) {
        c.collected = true;
        if (c.kind === 'heart') {
          p.hp = Math.min(p.maxHp, p.hp + 1);
          soundEngine.playStarCoin();
          this.spawnStarBurst(c.x, c.y, '#ff6e6e', 10);
        } else if (c.kind === 'star') {
          this.starsCollected++;
          this.coins += c.value;
          this.score += 350;
          primusService.logEvent('STAR', 350, c.value, this.elapsedMs);
          soundEngine.playStarCoin();
          this.companion.mood = 'happy';
          this.companion.moodTimer = 1.8;
          this.spawnStarBurst(c.x, c.y, '#ffe866', 18);
        } else {
          this.coins += c.value;
          this.score += 25;
          primusService.logEvent('COIN', 25, c.value, this.elapsedMs);
          soundEngine.playCoin(this.coinStreak);
          this.coinStreak = Math.min(10, this.coinStreak + 1);
          this.coinStreakTimer = 0.7;
          this.companion.mood = 'happy';
          this.companion.moodTimer = 0.8;
          this.spawnStarBurst(c.x, c.y, '#ffdf5e', 7);
        }
      }
    }

    for (const ch of this.level.chests) {
      if (ch.opened) continue;
      if (aabb(p.x, p.y, p.w, p.h, ch.x - 28, ch.y - 44, 56, 48)) {
        ch.opened = true;
        this.chestsOpened++;
        this.coins += ch.rewardCoins;
        this.score += 250 + ch.rewardCoins * 10;
        primusService.logEvent('CHEST', 250 + ch.rewardCoins * 10, ch.rewardCoins, this.elapsedMs);
        soundEngine.playChest();
        this.companion.mood = 'happy';
        this.companion.moodTimer = 2.0;
        this.spawnStarBurst(ch.x, ch.y - 24, '#ffd95e', 20);
        this.showToast(`Treasure found! +${ch.rewardCoins} coins`, 2.0);
      }
    }

    for (const o of this.level.obelisks) {
      const close = aabb(p.x, p.y, p.w, p.h, o.x - 42, o.y - 125, 84, 128);
      if (!close) continue;
      if (o.kind === 'checkpoint' && !o.activated) {
        this.activateObelisk(o);
      } else if (o.kind === 'switch' && !o.activated && p.attacking) {
        this.activateObelisk(o);
      } else if (o.kind === 'portal') {
        const lockedByBoss = Boolean(o.requiresBoss && this.boss && !this.boss.defeated);
        if (!lockedByBoss && !this.clearing) {
          this.completeStage();
        }
      }
    }
  }

  private activateObelisk(o: LevelDefinition['obelisks'][number]): void {
    if (o.activated) return;
    o.activated = true;
    soundEngine.playObelisk();
    this.companion.mood = 'happy';
    this.companion.moodTimer = 2.0;
    this.spawnStarBurst(o.x, o.y - 68, '#ffe066', 24);

    if (o.kind === 'checkpoint') {
      this.checkpointsHit++;
      this.checkpointSpawn = { x: o.x - 20, y: o.y - 54 };
      this.score += 100;
      primusService.logEvent('CHECKPOINT', 100, 0, this.elapsedMs);
      this.showToast('Checkpoint Obelisk Awakened!', 2.2);
    } else if (o.kind === 'switch') {
      this.switchesActivated++;
      this.score += 150;
      primusService.logEvent('SWITCH', 150, 0, this.elapsedMs);
      const req = this.level.requiredSwitches || 0;
      if (this.switchesActivated >= req) {
        this.level.barriers.forEach((b) => {
          if (b.openBySwitches) b.isOpen = true;
        });
        this.showToast('The Citadel Gate has opened!', 2.8);
      } else {
        this.showToast(`Obelisk awakened (${this.switchesActivated}/${req})`, 2.2);
      }
    }
  }

  private damagePlayer(amount: number, knockDir: number): void {
    const p = this.player;
    if (p.invulnTimer > 0 || this.clearing) return;
    p.hp = Math.max(0, p.hp - amount);
    this.damageTaken++;
    primusService.logEvent('DAMAGE', 0, 0, this.elapsedMs);
    p.invulnTimer = 1.35;
    p.hurtTimer = 0.28;
    p.vx = knockDir * 280;
    p.vy = -340;
    p.grounded = false;
    p.dashing = false;
    this.shakeMag = Math.max(this.shakeMag, 9);
    soundEngine.playHurt();
    this.companion.mood = 'alert';
    this.companion.moodTimer = 1.2;

    if (p.hp <= 0) {
      this.screen = 'GAME_OVER';
      this.emitHud();
      this.callbacks.onGameOver();
    }
  }

  private async completeStage(): Promise<void> {
    this.clearing = true;
    soundEngine.playVictory();
    this.spawnStarBurst(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, '#ffe878', 36);

    const zeroDamage = this.damageTaken === 0;
    const bonus = zeroDamage ? 500 : 0;
    this.score += bonus;

    const stars = Math.min(3, Math.max(1, this.starsCollected || (this.coins >= 45 ? 2 : 1)));
    const receipt = await primusService.finalizeAndVerifyRun({
      stageId: this.level.id,
      worldId: this.level.world,
      stageName: this.level.name,
      score: this.score,
      coins: this.coins,
      coinTarget: this.level.coinTarget,
      stars,
      clearTimeMs: this.elapsedMs,
      damageTaken: this.damageTaken,
      bossDefeated: Boolean(this.boss?.defeated),
      enemiesDefeated: this.enemiesDefeated,
      chestsOpened: this.chestsOpened,
      checkpointsHit: this.checkpointsHit,
    });

    this.screen = 'VICTORY';
    this.emitHud();
    this.callbacks.onStageClear(receipt);
  }

  private updateParticles(dt: number): void {
    this.particles = this.particles.filter((pt) => {
      pt.life += dt;
      if (pt.life >= pt.maxLife) return false;
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      return true;
    });
  }

  private updateFloatingTexts(dt: number): void {
    this.floatingTexts = this.floatingTexts.filter((ft) => {
      ft.life += dt;
      if (ft.life >= ft.maxLife) return false;
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
      return true;
    });
  }

  private spawnDustBurst(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y,
        vx: (Math.random() - 0.5) * 140,
        vy: -30 - Math.random() * 80,
        size: 5 + Math.random() * 4,
        color: '#f2ead8',
        alpha: 0.78,
        life: 0,
        maxLife: 0.4,
        gravity: 220,
        kind: 'dust',
      });
    }
  }

  private spawnFeatherBurst(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 180,
        vy: -40 + Math.random() * 100,
        size: 5.5,
        color: i % 2 === 0 ? '#ffe378' : '#ff9a36',
        alpha: 0.95,
        life: 0,
        maxLife: 0.55,
        gravity: 95,
        kind: 'feather',
      });
    }
  }

  private spawnStarBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const spd = 75 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 30,
        size: 5 + Math.random() * 4,
        color: i % 3 === 0 ? '#fffbe0' : color,
        alpha: 1,
        life: 0,
        maxLife: 0.52 + Math.random() * 0.25,
        gravity: 160,
        kind: 'star',
      });
    }
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      screen: this.screen,
      levelId: this.level.id,
      worldId: this.level.world,
      worldName: this.level.worldName,
      levelName: this.level.name,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      stamina: this.player.stamina,
      maxStamina: this.player.maxStamina,
      coins: this.coins,
      coinTarget: this.level.coinTarget,
      starsCollected: this.starsCollected,
      score: this.score,
      elapsedMs: this.elapsedMs,
      damageTaken: this.damageTaken,
      enemiesDefeated: this.enemiesDefeated,
      switchesActivated: this.switchesActivated,
      switchesRequired: this.level.requiredSwitches || 0,
      dashReady: this.player.dashCooldown <= 0 && this.player.stamina >= DASH_STAMINA,
      slashReady: this.player.attackCooldown <= 0 && this.player.stamina >= SLASH_STAMINA,
      gliding: this.player.gliding,
      boss:
        this.boss && !this.boss.defeated
          ? {
              name: this.boss.bossName,
              bossType: this.boss.bossType,
              hp: this.boss.hp,
              maxHp: this.boss.maxHp,
              phase: this.boss.phase,
              stunned: this.boss.coreExposed,
            }
          : null,
      toastMessage: this.toastMessage,
    });
  }

  private draw(): void {
    if (this.screen === 'TITLE' || this.screen === 'STAGE_SELECT') {
      this.renderer.renderTitle(this.time);
      return;
    }

    this.renderer.renderGame({
      level: this.level,
      player: this.player,
      companion: this.companion,
      boss: this.boss,
      enemies: this.enemies,
      projectiles: this.projectiles,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      time: this.time,
      shakeMag: this.shakeMag,
    });
  }
}
