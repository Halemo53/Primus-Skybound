import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  BossState,
  CompanionState,
  Enemy,
  FloatingText,
  LevelDefinition,
  Particle,
  PlayerState,
  Projectile,
} from '../types';
import { createProceduralTextures, type ProceduralTextures } from '../textures';
import {
  buildCompanionBot,
  buildOwlHero,
  type CompanionRig,
  type OwlHeroRig,
} from './owlModel';
import {
  buildChestGroup,
  buildCollectibleMesh,
  buildMushroomGroup,
  buildObeliskGroup,
  buildPlatformGroup,
  buildSacredTreeCitadel,
  WORLD_SCALE,
  type ObeliskRig,
  type PlatformFxRefs,
} from './worldModels';
import {
  buildBossRig,
  buildEnemyRig,
  createSharedEnemyGeometries,
  type BossRig,
  type EnemyRig,
  type SharedEnemyGeometries,
} from './enemyModels';

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeObject3D(
  obj: THREE.Object3D,
  sharedGeos?: Set<THREE.BufferGeometry>
): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry && (!sharedGeos || !sharedGeos.has(mesh.geometry))) {
      mesh.geometry.dispose();
    }
    const mat = (child as { material?: THREE.Material | THREE.Material[] }).material;
    if (mat) {
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else {
        mat.dispose();
      }
    }
  });
}

function findGroundBelowOwl(
  level: LevelDefinition,
  centerXpx: number,
  footYpx: number
): number | null {
  let bestY: number | null = null;
  for (const pl of level.platforms) {
    if (pl.kind === 'crumble' && (pl.crumbleState === 'falling' || pl.crumbleState === 'respawning')) {
      continue;
    }
    if (pl.kind === 'phase' && pl.phaseSolid === false) {
      continue;
    }
    if (centerXpx >= pl.x - 10 && centerXpx <= pl.x + pl.w + 10 && pl.y >= footYpx - 18) {
      if (bestY === null || pl.y < bestY) bestY = pl.y;
    }
  }
  for (const br of level.breakables) {
    if (br.broken) continue;
    if (centerXpx >= br.x - 6 && centerXpx <= br.x + br.w + 6 && br.y >= footYpx - 16) {
      if (bestY === null || br.y < bestY) bestY = br.y;
    }
  }
  return bestY;
}

export interface ThreeRenderState {
  level: LevelDefinition;
  player: PlayerState;
  companion: CompanionState;
  boss: BossState | null;
  enemies: Enemy[];
  projectiles: Projectile[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  time: number;
  shakeMag: number;
}

export class ThreeRenderer {
  public readonly isSoftwareGl: boolean;
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextures;
  private pmremEnv: THREE.WebGLRenderTarget;
  private sharedEnemyGeos: SharedEnemyGeometries;
  private sharedGeoSet: Set<THREE.BufferGeometry>;
  private contextLost = false;

  // Lighting
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private heroFillLight: THREE.PointLight;

  // Sky & Background
  private skyDome: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private starPoints!: THREE.Points;
  private cloudGroup = new THREE.Group();
  private castleGroup: THREE.Group;
  private dustPoints: THREE.Points;

  // Scene Roots & Ambient FX Refs
  private worldGroup = new THREE.Group();
  private titleGroup = new THREE.Group();
  private titleFx: PlatformFxRefs = { mistSprites: [], splashRings: [], swayProps: [] };
  private worldFx: PlatformFxRefs = {
    mistSprites: [],
    splashRings: [],
    swayProps: [],
    windmills: [],
    phasePlatforms: new Map(),
  };

  // Title Hero & Companion
  private titleOwl: OwlHeroRig;
  private titleBot: CompanionRig;
  private titleObelisk!: ObeliskRig;

  // Gameplay Entity Rigs
  private owlRig: OwlHeroRig;
  private owlDropShadow: THREE.Mesh;
  private botRig: CompanionRig;
  private prevBotX = 0;
  private botTrailSprites: Array<{ sprite: THREE.Sprite; age: number; maxAge: number }> = [];
  private botTrailTimer = 0;
  private bossRig: BossRig | null = null;
  private platformMeshes = new Map<string, THREE.Group>();
  private barrierMeshes = new Map<string, THREE.Mesh>();
  private breakableMeshes = new Map<string, THREE.Mesh>();
  private mushroomMeshes = new Map<string, THREE.Group>();
  private obeliskRigs = new Map<string, ObeliskRig>();
  private chestRigs = new Map<string, { root: THREE.Group; lid: THREE.Group }>();
  private coinMeshes = new Map<string, THREE.Group>();
  private updraftMeshes: THREE.Mesh[] = [];
  private enemyRigs = new Map<string, EnemyRig>();
  private projMeshes = new Map<string, THREE.Group>();

  // Pooled 3D particle & floating combat popup sprites
  private particleSprites: THREE.Sprite[] = [];
  private maxParticles = 96;
  private popupSprites: THREE.Sprite[] = [];
  private maxPopups = 16;

  // Pre-allocated math helpers
  private _camTarget = new THREE.Vector3();
  private _camLook = new THREE.Vector3();

  private activeLevelId = -1;
  private frameTimer = 0;
  private handleContextLost: (e: Event) => void;
  private handleContextRestored: () => void;

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(320, container.clientWidth || window.innerWidth);
    const h = Math.max(240, container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.handleContextLost = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.handleContextRestored = () => {
      this.contextLost = false;
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xb5e6ff, 68, 175);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmremEnv = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.pmremEnv.texture;
    this.scene.environmentIntensity = 0.24;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 260);
    this.camera.position.set(0, 2.2, 14.5);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.sharedEnemyGeos = createSharedEnemyGeometries();
    this.sharedGeoSet = new Set<THREE.BufferGeometry>(
      Object.values(this.sharedEnemyGeos).filter(
        (v): v is THREE.BufferGeometry => v instanceof THREE.BufferGeometry
      )
    );

    // 3-Point Sunlit Fantasy Lighting Rig (calibrated for rich chroma without washout)
    this.hemiLight = new THREE.HemisphereLight(0x9edbff, 0x6e5b3f, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1cc, 1.68);
    this.sunLight.position.set(14, 24, 16);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 70;
    const d = 19;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.022;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x88dcff, 0.72);
    this.rimLight.position.set(-14, 11, -15);
    this.scene.add(this.rimLight);

    this.heroFillLight = new THREE.PointLight(0xffdfb8, 0.44, 14);
    this.heroFillLight.position.set(0, 1.5, 4.5);
    this.scene.add(this.heroFillLight);

    // Radiant Sunlit Fantasy Sky Dome Shader
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x1673db) },
        midColor: { value: new THREE.Color(0x4ebeff) },
        bottomColor: { value: new THREE.Color(0xdaf4ff) },
        sunDir: { value: new THREE.Vector3(0.45, 0.55, -0.7).normalize() },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          vec3 col = h > 0.08
            ? mix(midColor, topColor, clamp((h - 0.08) * 1.4, 0.0, 1.0))
            : mix(bottomColor, midColor, clamp((h + 0.25) * 2.9, 0.0, 1.0));
          float sunAmt = max(dot(normalize(vDir), sunDir), 0.0);
          col += vec3(1.0, 0.94, 0.76) * pow(sunAmt, 14.0) * 0.38;
          col += vec3(1.0, 0.98, 0.90) * pow(sunAmt, 120.0) * 0.65;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(180, 28, 20), this.skyMat);
    this.scene.add(this.skyDome);

    // Twilight Starfield (visible in World 3)
    const starCount = 160;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 140;
      starPos[i * 3 + 1] = 2 + Math.random() * 44;
      starPos[i * 3 + 2] = -32 - Math.random() * 45;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        map: this.textures.sparkle,
        size: 0.72,
        color: 0xf4e3ff,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.starPoints.visible = false;
    this.scene.add(this.starPoints);

    this.buildClouds();
    this.scene.add(this.cloudGroup);

    this.castleGroup = buildSacredTreeCitadel(this.textures);
    this.castleGroup.position.set(16, -2, -38);
    this.scene.add(this.castleGroup);

    // Floating Golden Sunlit Dust Motes
    const moteCount = 96;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 46;
      motePos[i * 3 + 1] = (Math.random() - 0.5) * 18;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 16;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.dustPoints = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        map: this.textures.sparkle,
        size: 0.38,
        color: 0xfff3b8,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.scene.add(this.dustPoints);

    // Particle sprite pool
    for (let i = 0; i < this.maxParticles; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.sparkle,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      sp.visible = false;
      this.worldGroup.add(sp);
      this.particleSprites.push(sp);
    }

    // Floating combat juice popup pool
    for (let i = 0; i < this.maxPopups; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.popDmg1,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          depthTest: false,
        })
      );
      sp.visible = false;
      sp.renderOrder = 20;
      this.worldGroup.add(sp);
      this.popupSprites.push(sp);
    }

    // Companion cyan energy wing trail sprites
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.sparkle,
          color: 0x6ce8ff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      sp.visible = false;
      this.worldGroup.add(sp);
      this.botTrailSprites.push({ sprite: sp, age: 1, maxAge: 0.38 });
    }

    // Gameplay Hero, Projected Platform Drop Shadow & Companion
    this.owlRig = buildOwlHero(this.textures, this.isSoftwareGl);
    this.owlRig.contactShadow.visible = false;
    this.worldGroup.add(this.owlRig.root);

    this.owlDropShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.85),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      })
    );
    this.owlDropShadow.rotation.x = -Math.PI / 2;
    this.owlDropShadow.visible = false;
    this.worldGroup.add(this.owlDropShadow);

    this.botRig = buildCompanionBot();
    this.worldGroup.add(this.botRig.root);
    this.scene.add(this.worldGroup);

    // Live 3D Title Diorama
    this.titleOwl = buildOwlHero(this.textures, this.isSoftwareGl);
    this.titleBot = buildCompanionBot();
    this.buildTitleDiorama();
    this.scene.add(this.titleGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public getDomElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public scheduleNextFrame(cb: () => void): number {
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!sync) {
          this.frameTimer = window.setTimeout(cb, 80);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          this.frameTimer = window.setTimeout(poll, 6);
        } else {
          gl.deleteSync(sync);
          this.frameTimer = window.setTimeout(cb, 80);
        }
      };
      this.frameTimer = window.setTimeout(poll, 6);
      return this.frameTimer;
    }
    return requestAnimationFrame(cb);
  }

  public resize(): void {
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  }

  private buildClouds(): void {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xd4ecff,
      emissiveIntensity: 0.24,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.15,
    });
    const puffGeo = new THREE.SphereGeometry(1, 12, 10);
    for (let i = 0; i < 20; i++) {
      const cg = new THREE.Group();
      const lobes = 3 + (i % 3);
      for (let j = 0; j < lobes; j++) {
        const p = new THREE.Mesh(puffGeo, cloudMat);
        const s = 1.65 + (j === 1 ? 0.95 : 0.25) + ((i + j) % 2) * 0.42;
        p.scale.set(s * 1.28, s * 0.76, s * 0.95);
        p.position.set((j - lobes / 2) * 1.95, (j % 2) * 0.46, (j % 2) * 0.3);
        cg.add(p);
      }
      cg.position.set(
        (i - 10) * 10,
        i % 4 === 0 ? -7.5 : -4 + (i % 5) * 4.2,
        -20 - (i % 4) * 9
      );
      this.cloudGroup.add(cg);
    }
  }

  private buildTitleDiorama(): void {
    const centerPed = buildPlatformGroup(
      { id: 'tp_c', x: -120, y: 112, w: 240, h: 170, kind: 'citadel' },
      this.textures,
      this.titleFx
    );
    this.titleGroup.add(centerPed);

    const leftIsland = buildPlatformGroup(
      {
        id: 'tp_l',
        x: -450,
        y: 55,
        w: 240,
        h: 185,
        kind: 'island',
        hasRuin: true,
        hasArch: true,
        hasWaterfall: true,
        waterfallOffset: 0.72,
      },
      this.textures,
      this.titleFx
    );
    this.titleGroup.add(leftIsland);

    const rightIsland = buildPlatformGroup(
      { id: 'tp_r', x: 195, y: 42, w: 260, h: 190, kind: 'island', hasArch: true },
      this.textures,
      this.titleFx
    );
    this.titleGroup.add(rightIsland);

    this.titleObelisk = buildObeliskGroup(
      { id: 'tp_ob', x: 310, y: 42, kind: 'portal', activated: true },
      this.textures
    );
    this.titleGroup.add(this.titleObelisk.root);

    const mush = buildMushroomGroup(
      { id: 'tp_m', x: 222, y: 42, w: 58, bouncePower: 750 },
      this.textures
    );
    this.titleGroup.add(mush);

    this.titleOwl.root.scale.setScalar(2.45);
    this.titleOwl.root.position.set(0, -112 * WORLD_SCALE, 0.35);
    this.titleOwl.root.rotation.y = 0.08;
    this.titleGroup.add(this.titleOwl.root);

    this.titleBot.root.scale.setScalar(1.85);
    this.titleBot.root.position.set(2.55, -0.55, 0.65);
    this.titleGroup.add(this.titleBot.root);

    for (let i = 0; i < 3; i++) {
      const coin = buildCollectibleMesh({
        id: `tp_c_${i}`,
        x: -225 + i * 32,
        y: -10 + i * 18,
        kind: 'coin',
        value: 1,
      });
      coin.name = 'titleCoin';
      this.titleGroup.add(coin);
    }
  }

  public syncLevel(level: LevelDefinition): void {
    if (this.activeLevelId === level.id) return;
    this.activeLevelId = level.id;

    const clearMap = (map: Map<string, THREE.Object3D>) => {
      map.forEach((m) => {
        this.worldGroup.remove(m);
        disposeObject3D(m, this.sharedGeoSet);
      });
      map.clear();
    };
    clearMap(this.platformMeshes);
    clearMap(this.barrierMeshes);
    clearMap(this.breakableMeshes);
    clearMap(this.mushroomMeshes);
    clearMap(this.coinMeshes);
    clearMap(this.projMeshes);

    this.obeliskRigs.forEach((r) => {
      this.worldGroup.remove(r.root);
      disposeObject3D(r.root, this.sharedGeoSet);
    });
    this.obeliskRigs.clear();

    this.chestRigs.forEach((r) => {
      this.worldGroup.remove(r.root);
      disposeObject3D(r.root, this.sharedGeoSet);
    });
    this.chestRigs.clear();

    this.enemyRigs.forEach((r) => {
      this.worldGroup.remove(r.root);
      disposeObject3D(r.root, this.sharedGeoSet);
    });
    this.enemyRigs.clear();

    this.updraftMeshes.forEach((m) => {
      this.worldGroup.remove(m);
      disposeObject3D(m, this.sharedGeoSet);
    });
    this.updraftMeshes = [];
    this.worldFx = {
      mistSprites: [],
      splashRings: [],
      swayProps: [],
      windmills: [],
      phasePlatforms: new Map(),
    };

    if (this.bossRig) {
      this.worldGroup.remove(this.bossRig.root);
      disposeObject3D(this.bossRig.root, this.sharedGeoSet);
      this.bossRig = null;
    }

    this.skyMat.uniforms.topColor.value.set(level.sky.top);
    this.skyMat.uniforms.midColor.value.set(level.sky.mid);
    this.skyMat.uniforms.bottomColor.value.set(level.sky.horizon);
    (this.scene.fog as THREE.Fog).color.set(level.sky.horizon);

    this.sunLight.color.set(level.sky.sunLightColor || '#fff1cc');
    this.hemiLight.color.set(level.sky.hemiSkyColor || '#9edbff');
    this.hemiLight.groundColor.set(level.sky.hemiGroundColor || '#6e5b3f');
    this.starPoints.visible = Boolean(level.sky.showStars);
    (this.dustPoints.material as THREE.PointsMaterial).color.set(level.sky.moteColor || '#fff3b8');

    level.platforms.forEach((p) => {
      const grp = buildPlatformGroup(p, this.textures, this.worldFx);
      this.worldGroup.add(grp);
      this.platformMeshes.set(p.id, grp);
    });

    level.updrafts.forEach((u) => {
      const isHoriz = u.kind === 'wind_h';
      if (isHoriz) {
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(u.w * WORLD_SCALE, u.h * WORLD_SCALE * 0.72),
          new THREE.MeshBasicMaterial({
            map: this.textures.windStream,
            color: 0xffefc2,
            transparent: true,
            opacity: 0.48,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        mesh.position.set((u.x + u.w / 2) * WORLD_SCALE, -(u.y + u.h / 2) * WORLD_SCALE, -0.15);
        this.worldGroup.add(mesh);
        this.updraftMeshes.push(mesh);
      } else {
        const mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(u.w * WORLD_SCALE * 0.45, u.w * WORLD_SCALE * 0.5, u.h * WORLD_SCALE, 14, 1, true),
          new THREE.MeshBasicMaterial({
            map: this.textures.windStream,
            color: u.kind === 'wind_v' ? 0xffe49e : 0xaaf2ff,
            transparent: true,
            opacity: 0.32,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        mesh.position.set((u.x + u.w / 2) * WORLD_SCALE, -(u.y + u.h / 2) * WORLD_SCALE, 0);
        this.worldGroup.add(mesh);
        this.updraftMeshes.push(mesh);
      }
    });

    level.barriers.forEach((b) => {
      const isPrism = b.kind === 'prism';
      const isGate = b.kind === 'gate';
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(b.w * WORLD_SCALE, b.h * WORLD_SCALE, 2.2),
        new THREE.MeshStandardMaterial({
          color: isGate ? 0xffd252 : isPrism ? 0xe070ff : 0x5be3ff,
          emissive: isGate ? 0xf2a318 : isPrism ? 0xa626ff : 0x1ebdff,
          emissiveIntensity: 1.5,
          transparent: true,
          opacity: 0.66,
          toneMapped: false,
        })
      );
      mesh.position.set((b.x + b.w / 2) * WORLD_SCALE, -(b.y + b.h / 2) * WORLD_SCALE, 0);
      this.worldGroup.add(mesh);
      this.barrierMeshes.set(b.id, mesh);
    });

    level.breakables.forEach((br) => {
      const isCrystal = br.kind === 'crystal';
      const mesh = new THREE.Mesh(
        isCrystal
          ? new THREE.OctahedronGeometry(Math.max(br.w, br.h) * WORLD_SCALE * 0.54, 0)
          : new THREE.BoxGeometry(br.w * WORLD_SCALE, br.h * WORLD_SCALE, 1.5),
        new THREE.MeshStandardMaterial({
          map: isCrystal ? this.textures.twilightCrystal : this.textures.stone,
          bumpMap: this.textures.stoneBump,
          bumpScale: 0.045,
          color: isCrystal ? 0xc278ff : 0xe6c78e,
          emissive: isCrystal ? 0x621cc9 : 0x7a5009,
          emissiveIntensity: isCrystal ? 0.65 : 0.34,
          roughness: isCrystal ? 0.25 : 0.7,
        })
      );
      mesh.position.set((br.x + br.w / 2) * WORLD_SCALE, -(br.y + br.h / 2) * WORLD_SCALE, 0);
      mesh.castShadow = true;
      this.worldGroup.add(mesh);
      this.breakableMeshes.set(br.id, mesh);
    });

    level.mushrooms.forEach((m) => {
      const grp = buildMushroomGroup(m, this.textures);
      this.worldGroup.add(grp);
      this.mushroomMeshes.set(m.id, grp);
    });

    level.obelisks.forEach((o) => {
      const rig = buildObeliskGroup(o, this.textures);
      this.worldGroup.add(rig.root);
      this.obeliskRigs.set(o.id, rig);
    });

    level.chests.forEach((ch) => {
      const rig = buildChestGroup();
      rig.root.position.set(ch.x * WORLD_SCALE, -ch.y * WORLD_SCALE, 0);
      this.worldGroup.add(rig.root);
      this.chestRigs.set(ch.id, rig);
    });

    level.coins.forEach((c) => {
      const grp = buildCollectibleMesh(c);
      this.worldGroup.add(grp);
      this.coinMeshes.set(c.id, grp);
    });

    if (level.isBossStage) {
      this.bossRig = buildBossRig(level.bossType || 'colossus', this.textures);
      this.worldGroup.add(this.bossRig.root);
    }
  }

  public renderTitle(time: number): void {
    if (this.contextLost) return;
    this.titleGroup.visible = true;
    this.worldGroup.visible = false;

    this.skyMat.uniforms.topColor.value.set(0x1673db);
    this.skyMat.uniforms.midColor.value.set(0x4ebeff);
    this.skyMat.uniforms.bottomColor.value.set(0xdaf4ff);
    (this.scene.fog as THREE.Fog).color.set(0xb5e6ff);
    this.sunLight.color.set('#fff1cc');
    this.hemiLight.color.set('#9edbff');
    this.hemiLight.groundColor.set('#6e5b3f');
    this.starPoints.visible = false;
    (this.dustPoints.material as THREE.PointsMaterial).color.set('#fff3b8');

    this.textures.waterfall.offset.y = -(time * 1.15) % 1;
    this.animateEnvironmentFx(this.titleFx, time);

    const breath = Math.sin(time * 2.1);
    this.titleOwl.bodyPivot.scale.set(1 + breath * 0.015, 1 - breath * 0.015, 1);
    this.titleOwl.headGroup.rotation.y = Math.sin(time * 0.9) * 0.14;
    this.titleOwl.wingRight.rotation.z = 0.65 + Math.sin(time * 3.1) * 0.18;
    this.titleOwl.wingLeft.rotation.z = -0.15 - Math.sin(time * 2.2) * 0.08;
    const blink = time % 4.1 > 3.96;
    this.titleOwl.eyelidLeft.visible = blink;
    this.titleOwl.eyelidRight.visible = blink;
    this.titleOwl.coreMaterial.emissiveIntensity = 1.45 + Math.sin(time * 3.2) * 0.35;

    this.titleBot.root.position.y = -0.55 + Math.sin(time * 2.4) * 0.28;
    this.titleBot.root.position.x = 2.65 + Math.cos(time * 1.5) * 0.22;
    this.titleBot.root.rotation.y = -0.22 + Math.sin(time * 1.1) * 0.16;
    this.titleBot.root.rotation.z = Math.sin(time * 1.5) * 0.12;
    const cFlap = Math.sin(time * 18) * 0.48;
    this.titleBot.wingLeft.rotation.y = cFlap;
    this.titleBot.wingRight.rotation.y = -cFlap;

    this.titleObelisk.capstone.position.y = 3.12 + Math.sin(time * 2.6) * 0.14;
    this.titleObelisk.capstone.rotation.y = time * 1.2;
    this.titleObelisk.runePlane.rotation.z = time * 1.4;
    (this.titleObelisk.beam.material as THREE.MeshBasicMaterial).opacity = 0.24 + Math.sin(time * 3) * 0.06;

    this.titleGroup.children.forEach((child) => {
      if (child.name === 'titleCoin') {
        child.rotation.y = time * 2.5;
      }
    });

    this.castleGroup.position.set(11.5, -1.5 + Math.sin(time * 0.6) * 0.3, -36);
    this.castleGroup.scale.setScalar(1.0);
    this.animateCloudsAndDust(time, 0);

    this.skyDome.position.set(0, 0, 0);
    this.camera.position.set(Math.sin(time * 0.25) * 0.45, 0.9, 13.8);
    this.camera.lookAt(0, -0.35, 0);
    this.sunLight.position.set(10, 20, 14);
    this.sunLight.target.position.set(0, 0, 0);
    this.heroFillLight.position.set(0, 0.5, 4.5);

    this.renderer.render(this.scene, this.camera);
  }

  public renderGame(state: ThreeRenderState): void {
    if (this.contextLost) return;
    const { level, player, companion, boss, enemies, projectiles, particles, floatingTexts, time, shakeMag } = state;
    this.titleGroup.visible = false;
    this.worldGroup.visible = true;
    this.syncLevel(level);

    // Waterfall & wind-stream scroll, mist billowing, splash rings, windmills, swaying flowers/grass/vines
    this.textures.waterfall.offset.y = -(time * 1.25) % 1;
    this.textures.windStream.offset.x = -(time * 1.8) % 1;
    this.animateEnvironmentFx(this.worldFx, time);

    // Sync moving / crumbling / phase platforms
    level.platforms.forEach((p) => {
      const m = this.platformMeshes.get(p.id);
      if (!m) return;
      let shakeX = 0;
      if (p.kind === 'crumble' && p.crumbleState === 'shaking') {
        shakeX = Math.sin(time * 55) * 0.08;
      }
      m.position.set((p.x + p.w / 2) * WORLD_SCALE + shakeX, -p.y * WORLD_SCALE, 0);
      if (p.kind === 'phase') {
        const ref = this.worldFx.phasePlatforms?.get(p.id);
        const solid = p.phaseSolid !== false;
        const warn = p.phaseWarn ?? 0;
        const flicker = warn > 0 && solid ? (Math.sin(time * 32) > 0 ? 0.92 : 0.35) : solid ? 0.92 : 0.16;
        ref?.mats.forEach((mat) => {
          mat.opacity = flicker;
        });
        m.visible = true;
      } else {
        m.visible = !(p.kind === 'crumble' && p.crumbleState === 'respawning' && Math.floor(time * 12) % 2 === 0);
      }
    });

    // Sync barriers
    level.barriers.forEach((b) => {
      const mesh = this.barrierMeshes.get(b.id);
      if (!mesh) return;
      if (b.isOpen) {
        mesh.visible = false;
      } else if ((b.kind === 'dash' || b.kind === 'prism') && b.cyclePeriod) {
        const cycle = ((time + (b.activeOffset || 0)) % b.cyclePeriod) / b.cyclePeriod;
        mesh.visible = cycle < 0.68;
      } else {
        mesh.visible = true;
      }
    });

    // Sync breakable blocks
    level.breakables.forEach((br) => {
      const m = this.breakableMeshes.get(br.id);
      if (m) m.visible = !br.broken;
    });

    // Sync mushrooms squash
    level.mushrooms.forEach((mu) => {
      const m = this.mushroomMeshes.get(mu.id);
      if (!m) return;
      const sq = mu.squash ?? 0;
      m.scale.set(1 + sq * 0.25, 1 - sq * 0.3, 1 + sq * 0.25);
    });

    // Sync obelisks
    level.obelisks.forEach((o) => {
      const rig = this.obeliskRigs.get(o.id);
      if (!rig) return;
      const locked = Boolean(o.requiresBoss && boss && !boss.defeated);
      const active = Boolean(o.activated || (o.kind === 'portal' && !locked));
      rig.capstone.position.y = 3.12 + Math.sin(time * 2.8) * 0.12;
      rig.capstone.rotation.y = time * (active ? 2.2 : 0.7);
      rig.runePlane.rotation.z = time * (active ? 2.0 : 0.45);
      (rig.beam.material as THREE.MeshBasicMaterial).opacity = active && !locked ? 0.26 + Math.sin(time * 3.5) * 0.08 : 0;
      rig.light.intensity = locked ? 0.6 : active ? 2.6 : 0.9;
      rig.light.color.setHex(locked ? 0x9e5bff : o.kind === 'switch' && !active ? 0x5be3ff : 0xffc847);
    });

    // Sync chests
    level.chests.forEach((ch) => {
      const rig = this.chestRigs.get(ch.id);
      if (!rig) return;
      const targetRot = ch.opened ? -1.45 : 0;
      rig.lid.rotation.x = THREE.MathUtils.lerp(rig.lid.rotation.x, targetRot, 0.14);
    });

    // Sync coins / stars / hearts
    level.coins.forEach((c) => {
      const m = this.coinMeshes.get(c.id);
      if (!m) return;
      m.visible = !c.collected;
      if (!c.collected) {
        m.position.y = -c.y * WORLD_SCALE + Math.sin(time * 3.8 + (c.bobOffset || 0)) * 0.14;
        m.rotation.y = time * (c.kind === 'star' ? 2.0 : 2.8) + (c.bobOffset || 0);
      }
    });

    // Sync Owl Hero
    const px = (player.x + player.w / 2) * WORLD_SCALE;
    const py = -(player.y + player.h) * WORLD_SCALE;
    this.owlRig.root.position.set(px, py, 0);
    const targetYaw = player.facing === 1 ? 0.56 : -0.56;
    this.owlRig.root.rotation.y = THREE.MathUtils.lerp(this.owlRig.root.rotation.y, targetYaw, 0.2);

    const tiltZ = player.facing * -THREE.MathUtils.clamp(player.vx / 400, -1, 1) * 0.12;
    this.owlRig.bodyPivot.rotation.z = tiltZ;
    this.owlRig.bodyPivot.scale.set(player.squashX, player.squashY, 1);

    this.owlRig.eyelidLeft.visible = player.eyeClosed;
    this.owlRig.eyelidRight.visible = player.eyeClosed;
    const energyRatio = player.stamina / player.maxStamina;
    this.owlRig.coreMaterial.emissiveIntensity = 0.8 + energyRatio * 1.5;
    this.owlRig.dashShield.visible = player.dashing;
    if (player.dashing) {
      const pulse = 1 + Math.sin(time * 40) * 0.1;
      this.owlRig.dashShield.scale.set(pulse * 1.15, pulse, 1);
    }

    const running = player.grounded && Math.abs(player.vx) > 25;
    if (running) {
      this.owlRig.footLeft.position.z = Math.sin(player.runPhase) * 0.13;
      this.owlRig.footRight.position.z = -Math.sin(player.runPhase) * 0.13;
      this.owlRig.footLeft.position.y = Math.max(0, Math.cos(player.runPhase) * 0.08);
      this.owlRig.footRight.position.y = Math.max(0, -Math.cos(player.runPhase) * 0.08);
    } else {
      this.owlRig.footLeft.position.set(-0.125, 0, 0.02);
      this.owlRig.footRight.position.set(0.125, 0, 0.02);
    }

    const wingFlap = player.gliding
      ? Math.sin(time * 22) * 0.35 + 1.05
      : !player.grounded
      ? Math.sin(time * 14) * 0.35 + 0.52
      : player.attacking
      ? 1.2
      : Math.sin(time * 3.5) * 0.08 + 0.1;
    this.owlRig.wingLeft.rotation.z = -wingFlap;
    this.owlRig.wingRight.rotation.z = player.attacking ? 1.35 : wingFlap;
    this.owlRig.root.visible = !(player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0);

    // Dynamic platform-projected drop-shadow directly beneath the owl
    const groundYpx = findGroundBelowOwl(level, player.x + player.w / 2, player.y + player.h);
    if (groundYpx !== null) {
      const distUnits = Math.max(0, (groundYpx - (player.y + player.h)) * WORLD_SCALE);
      const falloff = Math.max(0, 1 - distUnits / 7.5);
      if (falloff > 0.02) {
        this.owlDropShadow.visible = true;
        this.owlDropShadow.position.set(px, -groundYpx * WORLD_SCALE + 0.03, 0);
        const s = Math.max(0.45, 1.05 - distUnits * 0.075);
        this.owlDropShadow.scale.set(s, s, 1);
        (this.owlDropShadow.material as THREE.MeshBasicMaterial).opacity = 0.58 * falloff;
      } else {
        this.owlDropShadow.visible = false;
      }
    } else {
      this.owlDropShadow.visible = false;
    }

    this.heroFillLight.position.set(px + player.facing * 0.8, py + 1.2, 4.2);

    // Sync Companion Bot with smooth banking tilt & blue energy wing trail
    const botX = companion.x * WORLD_SCALE;
    const botY = -companion.y * WORLD_SCALE;
    const botVelX = (companion.x - this.prevBotX) * WORLD_SCALE;
    this.prevBotX = companion.x;

    this.botRig.root.position.set(botX, botY, 0.25);
    this.botRig.root.rotation.y = targetYaw * 0.5 + Math.sin(time * 1.4) * 0.15;
    this.botRig.root.rotation.z = THREE.MathUtils.lerp(
      this.botRig.root.rotation.z,
      THREE.MathUtils.clamp(-botVelX * 2.2, -0.35, 0.35),
      0.22
    );
    const cFlap = Math.sin(companion.wingPhase) * 0.52;
    this.botRig.wingLeft.rotation.y = cFlap;
    this.botRig.wingRight.rotation.y = -cFlap;
    const haloMat = this.botRig.halo.material as THREE.MeshBasicMaterial;
    haloMat.opacity = companion.mood === 'pulse' ? 0.55 + Math.sin(time * 8) * 0.25 : 0;

    if (time - this.botTrailTimer > 0.055) {
      this.botTrailTimer = time;
      const slot = this.botTrailSprites.find((t) => t.age >= t.maxAge);
      if (slot) {
        slot.age = 0;
        slot.sprite.position.set(botX, botY - 0.05, 0.18);
        slot.sprite.visible = true;
      }
    }
    this.botTrailSprites.forEach((slot) => {
      if (slot.age >= slot.maxAge) {
        slot.sprite.visible = false;
        return;
      }
      slot.age += 0.016;
      const p = Math.min(1, slot.age / slot.maxAge);
      (slot.sprite.material as THREE.SpriteMaterial).opacity = (1 - p) * 0.65;
      const sz = 0.36 * (1 - p * 0.65);
      slot.sprite.scale.set(sz, sz, 1);
      if (slot.age >= slot.maxAge) slot.sprite.visible = false;
    });

    // Sync Articulated Enemies
    const activeEnemyIds = new Set<string>();
    enemies.forEach((e) => {
      if (!e.alive) return;
      activeEnemyIds.add(e.id);
      let rig = this.enemyRigs.get(e.id);
      if (!rig) {
        rig = buildEnemyRig(e, this.sharedEnemyGeos, this.textures);
        this.worldGroup.add(rig.root);
        this.enemyRigs.set(e.id, rig);
      }

      const ex = (e.x + e.w / 2) * WORLD_SCALE;
      const ey =
        e.kind === 'knight' || e.kind === 'sentinel'
          ? -(e.y + e.h) * WORLD_SCALE
          : -(e.y + e.h / 2) * WORLD_SCALE;
      rig.root.position.set(ex, ey, 0);
      rig.bodyPivot.rotation.y = e.facing === 1 ? 0.36 : -0.36;

      // White emissive hit flash
      if (e.hitFlash > 0) {
        rig.bodyMat.emissive.setHex(0xffffff);
        rig.bodyMat.emissiveIntensity = 2.6;
      } else if (e.kind === 'wisp') {
        if (e.state === 'telegraph') {
          rig.bodyMat.emissive.setHex(0xd64dff);
          rig.bodyMat.emissiveIntensity = 1.8 + Math.sin(time * 26) * 0.5;
        } else {
          rig.bodyMat.emissive.setHex(0x45187a);
          rig.bodyMat.emissiveIntensity = 0.8;
        }
      } else if (e.kind === 'bat') {
        rig.bodyMat.emissive.setHex(0x2c1147);
        rig.bodyMat.emissiveIntensity = 0.45;
      } else if (e.kind === 'sentinel') {
        rig.bodyMat.emissive.setHex(0x58149c);
        rig.bodyMat.emissiveIntensity = e.state === 'telegraph' ? 0.85 : 0.45;
      } else {
        rig.bodyMat.emissive.setHex(0x9e36ff);
        rig.bodyMat.emissiveIntensity = e.state === 'telegraph' ? 1.9 : 1.35;
      }

      // Billboarded Enemy HP Bar (visible once damaged)
      if (e.hp < e.maxHp && e.hp > 0) {
        rig.hpBarGroup.visible = true;
        const hpRatio = Math.max(0.01, e.hp / e.maxHp);
        rig.hpFillMesh.scale.x = hpRatio;
        rig.hpFillMesh.position.x = -(1 - hpRatio) * 0.51;
      } else {
        rig.hpBarGroup.visible = false;
      }

      // Archetype Animations
      if (e.kind === 'wisp') {
        if (rig.emberRing) rig.emberRing.rotation.y = time * 3.4 + e.animPhase;
        rig.bodyPivot.rotation.z =
          e.state === 'lunge'
            ? -e.facing * 0.34
            : e.state === 'telegraph'
            ? e.facing * 0.16
            : Math.sin(time * 2.5 + e.animPhase) * 0.06;
      } else if (e.kind === 'bat') {
        const bFlap = Math.sin(time * 18 + e.animPhase) * 0.55;
        if (rig.wingLeft) rig.wingLeft.rotation.y = bFlap;
        if (rig.wingRight) rig.wingRight.rotation.y = -bFlap;
        rig.bodyPivot.rotation.x = e.state === 'lunge' ? 0.48 : 0.08;
        if (rig.glintOrb) {
          (rig.glintOrb.material as THREE.MeshBasicMaterial).opacity =
            e.state === 'telegraph' ? 0.6 + Math.sin(time * 32) * 0.35 : 0;
        }
      } else if (e.kind === 'sentinel') {
        const charge = e.chargeRatio ?? 0;
        const spinMult = e.state === 'telegraph' ? 1 + charge * 4.5 : 1;
        rig.rings?.forEach((ring, idx) => {
          ring.rotation.z = time * (idx % 2 === 0 ? 1.8 : -2.2) * spinMult;
        });
        if (rig.coreMat) {
          rig.coreMat.emissiveIntensity = e.state === 'telegraph' ? 1.8 + charge * 2.4 : 1.65;
        }
      } else {
        // Corrupted Moss Golem ('knight')
        const charge = e.chargeRatio ?? 0;
        rig.bodyPivot.rotation.z =
          e.state === 'patrol' ? Math.sin(time * 8 + e.animPhase) * 0.065 : 0;
        const lift =
          e.state === 'telegraph'
            ? 0.45 + charge * 0.65
            : e.state === 'lunge'
            ? -0.35
            : Math.sin(time * 8 + e.animPhase) * 0.1;
        if (rig.armLeft && rig.armRight) {
          rig.armLeft.position.y = 0.62 + lift;
          rig.armRight.position.y = 0.62 + lift;
          const fistRot = e.state === 'lunge' ? -1.1 : e.state === 'telegraph' ? 0.45 : 0;
          rig.armLeft.rotation.x = fistRot;
          rig.armRight.rotation.x = fistRot;
        }
        if (rig.slamWarn) {
          const warnMat = rig.slamWarn.material as THREE.MeshBasicMaterial;
          warnMat.opacity = e.state === 'telegraph' ? 0.45 + charge * 0.48 : 0;
          rig.slamWarn.scale.setScalar(0.85 + charge * 0.78);
        }
      }
    });
    this.enemyRigs.forEach((rig, id) => {
      if (!activeEnemyIds.has(id)) {
        this.worldGroup.remove(rig.root);
        disposeObject3D(rig.root, this.sharedGeoSet);
        this.enemyRigs.delete(id);
      }
    });

    // Sync World Bosses (Colossus / Wyvern / Warden / Overlord)
    if (this.bossRig && boss) {
      this.bossRig.root.visible = boss.active && !boss.defeated;
      if (this.bossRig.root.visible) {
        const bossCenterX = (boss.x + boss.w / 2) * WORLD_SCALE;
        this.bossRig.root.position.set(
          bossCenterX + (boss.hitFlash > 0 ? Math.sin(time * 80) * 0.14 : 0),
          -(boss.y + boss.h) * WORLD_SCALE,
          0
        );

        const isPhase2 = boss.phase >= 2;
        if (boss.hitFlash > 0) {
          this.bossRig.bodyMat.emissive.setHex(0xffffff);
          this.bossRig.bodyMat.emissiveIntensity = 2.8;
        } else if (isPhase2) {
          this.bossRig.bodyMat.emissive.setHex(0xff4070);
          this.bossRig.bodyMat.emissiveIntensity = 2.0;
        } else {
          const baseEmissive =
            boss.bossType === 'wyvern' ? 0x6b2205 : boss.bossType === 'warden' ? 0x621cc9 : boss.bossType === 'overlord' ? 0x5c119e : 0x9933ff;
          this.bossRig.bodyMat.emissive.setHex(baseEmissive);
          this.bossRig.bodyMat.emissiveIntensity = boss.bossType === 'wyvern' ? 0.5 : 1.25;
        }

        const pSpin = isPhase2 ? 3.5 : 1.4;
        this.bossRig.pauldronLeft.rotation.y = time * pSpin;
        this.bossRig.pauldronRight.rotation.y = -time * pSpin;

        if (boss.bossType === 'colossus' || boss.bossType === 'overlord') {
          this.bossRig.armLeft.position.y = 1.55 + boss.armLift * 2.1;
          this.bossRig.armRight.position.y = 1.55 + boss.armLift * 2.1;
        }

        if (boss.bossType === 'wyvern' && this.bossRig.wingLeft && this.bossRig.wingRight) {
          const flap = Math.sin(time * (boss.state === 'dive' ? 16 : 9)) * 0.55;
          this.bossRig.wingLeft.rotation.z = -flap + 0.15;
          this.bossRig.wingRight.rotation.z = flap - 0.15;
          this.bossRig.root.rotation.y = boss.facing === 1 ? 0.35 : -0.35;
        }

        if (this.bossRig.prismRing) {
          this.bossRig.prismRing.rotation.y = time * (boss.state === 'beam' ? 4.2 : 1.5);
          this.bossRig.prismRing.rotation.z = Math.sin(time * 1.3) * 0.25;
        }

        if (this.bossRig.shieldPlates) {
          const shHp = boss.shieldHp ?? 0;
          this.bossRig.shieldPlates.forEach((plate, idx) => {
            plate.visible = !boss.coreExposed && idx < shHp;
            const ang = time * 2.2 + (idx * Math.PI * 2) / 3;
            plate.position.set(Math.cos(ang) * 2.2, 2.0 + Math.sin(time * 3 + idx) * 0.2, Math.sin(ang) * 1.2);
            plate.rotation.y = -ang + Math.PI * 0.5;
          });
        }

        if (this.bossRig.crownHalo) {
          this.bossRig.crownHalo.rotation.z = time * 1.6;
        }

        if (this.bossRig.beamLeft && this.bossRig.beamRight) {
          const firing = boss.state === 'beam' || boss.state === 'telegraph_beam';
          this.bossRig.beamLeft.visible = firing;
          this.bossRig.beamRight.visible = firing;
          if (firing) {
            const ang = boss.beamAngle ?? 0;
            this.bossRig.beamLeft.rotation.z = -0.42 + ang;
            this.bossRig.beamRight.rotation.z = 0.42 + ang;
            const op = boss.state === 'telegraph_beam' ? 0.22 + Math.sin(time * 28) * 0.1 : 0.78;
            (this.bossRig.beamLeft.material as THREE.MeshBasicMaterial).opacity = op;
            (this.bossRig.beamRight.material as THREE.MeshBasicMaterial).opacity = op;
          }
        }

        this.bossRig.coreMat.color.setHex(boss.coreExposed ? 0xffe666 : isPhase2 ? 0xff70a6 : 0xc26bff);
        this.bossRig.coreMat.emissive.setHex(boss.coreExposed ? 0xffae00 : isPhase2 ? 0xff2e63 : 0x9933ff);
        this.bossRig.coreMat.emissiveIntensity = boss.coreExposed ? 2.6 : isPhase2 ? 2.3 : 1.8;
        this.bossRig.eyeMat.color.setHex(boss.coreExposed ? 0xffe066 : 0xff5a47);

        // Floor slam/dive telegraph zone
        const tzMat = this.bossRig.targetZone.material as THREE.MeshBasicMaterial;
        if (boss.slamTargetX !== undefined) {
          this.bossRig.targetZone.position.x = boss.slamTargetX * WORLD_SCALE - bossCenterX;
          tzMat.opacity = 0.52 + Math.sin(time * 20) * 0.25;
          const tzScale = 0.92 + Math.sin(time * 16) * 0.1;
          this.bossRig.targetZone.scale.setScalar(tzScale);
        } else {
          tzMat.opacity = 0;
        }

        // Expanding 3D shockwave ring
        if (boss.shockwaveAge !== undefined) {
          this.bossRig.shockwaveRing.visible = true;
          const swT = Math.min(1, boss.shockwaveAge / 0.85);
          this.bossRig.shockwaveRing.scale.setScalar(1 + swT * 5.2);
          (this.bossRig.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = (1 - swT) * 0.88;
        } else {
          this.bossRig.shockwaveRing.visible = false;
        }
      }
    }

    // Sync Projectiles
    const activeProjIds = new Set<string>();
    projectiles.forEach((pr) => {
      activeProjIds.add(pr.id);
      let grp = this.projMeshes.get(pr.id);
      if (!grp) {
        grp = this.createProjectileMesh(pr);
        this.worldGroup.add(grp);
        this.projMeshes.set(pr.id, grp);
      }
      grp.position.set((pr.x + pr.w / 2) * WORLD_SCALE, -(pr.y + pr.h / 2) * WORLD_SCALE, 0.25);
      if (pr.kind === 'slash') {
        grp.rotation.y = pr.vx >= 0 ? 0 : Math.PI;
      } else if (pr.kind === 'boulder') {
        grp.rotation.z = time * 6;
      }
    });
    this.projMeshes.forEach((grp, id) => {
      if (!activeProjIds.has(id)) {
        this.worldGroup.remove(grp);
        disposeObject3D(grp, this.sharedGeoSet);
        this.projMeshes.delete(id);
      }
    });

    // Sync 3D particle sprite pool
    for (let i = 0; i < this.maxParticles; i++) {
      const sp = this.particleSprites[i];
      const pt = particles[i];
      if (!pt) {
        sp.visible = false;
        continue;
      }
      sp.visible = true;
      sp.position.set(pt.x * WORLD_SCALE, -pt.y * WORLD_SCALE, 0.45);
      const t = pt.life / pt.maxLife;
      const mat = sp.material as THREE.SpriteMaterial;
      mat.map = pt.kind === 'feather' ? this.textures.feather : this.textures.sparkle;
      mat.color.set(pt.color);
      mat.opacity = Math.max(0, pt.alpha * (1 - t));
      const sz = Math.max(0.08, pt.size * WORLD_SCALE * 3.4 * (1 - t * 0.45));
      sp.scale.set(sz, sz, 1);
    }

    // Sync Floating Combat Juice Popups
    for (let i = 0; i < this.maxPopups; i++) {
      const sp = this.popupSprites[i];
      const ft = floatingTexts[i];
      if (!ft) {
        sp.visible = false;
        continue;
      }
      sp.visible = true;
      sp.position.set(ft.x * WORLD_SCALE, -ft.y * WORLD_SCALE, 0.9);
      const t = Math.min(1, ft.life / ft.maxLife);
      const mat = sp.material as THREE.SpriteMaterial;
      mat.map =
        ft.text === 'PURIFIED!'
          ? this.textures.popPurified
          : ft.text.includes('CRIT')
          ? this.textures.popCrit2
          : this.textures.popDmg1;
      mat.opacity = t < 0.72 ? 1 : Math.max(0, (1 - t) / 0.28);
      const popBoost = t < 0.18 ? 0.65 + (t / 0.18) * 0.55 : 1.2 - t * 0.2;
      const sc = (ft.scale ?? 1.0) * popBoost;
      sp.scale.set(2.05 * sc, 0.76 * sc, 1);
    }

    // Smooth Tracking 2.5D Perspective Camera + Subtle Look-Ahead & Shake
    const lookAheadX = player.facing * 2.1;
    const minCamX = 6;
    const maxCamX = Math.max(minCamX, level.width * WORLD_SCALE - 6);
    const targetX = THREE.MathUtils.clamp(px + lookAheadX, minCamX, maxCamX);
    const targetY = THREE.MathUtils.clamp(py + 2.35, -18, 2);

    this._camTarget.set(targetX, targetY, 15.8);
    this.camera.position.lerp(this._camTarget, 0.09);

    if (shakeMag > 0.1) {
      this.camera.position.x += (Math.random() - 0.5) * shakeMag * 0.035;
      this.camera.position.y += (Math.random() - 0.5) * shakeMag * 0.035;
    }

    this._camLook.set(this.camera.position.x + player.facing * 0.45, this.camera.position.y - 0.8, 0);
    this.camera.lookAt(this._camLook);

    this.skyDome.position.set(this.camera.position.x, this.camera.position.y, 0);
    this.sunLight.position.set(this.camera.position.x + 12, this.camera.position.y + 22, 16);
    this.sunLight.target.position.set(this.camera.position.x, this.camera.position.y - 2, 0);

    this.castleGroup.scale.setScalar(level.sky.castleScale * 1.15);
    this.castleGroup.position.set(
      this.camera.position.x * 0.88 + 12,
      -5 + level.sky.castleOffsetY * 0.08 + Math.sin(time * 0.6) * 0.3,
      -38 + level.id * 2.2
    );

    this.animateCloudsAndDust(time, this.camera.position.x);
    this.renderer.render(this.scene, this.camera);
  }

  private animateEnvironmentFx(fx: PlatformFxRefs, time: number): void {
    for (let i = 0; i < fx.mistSprites.length; i++) {
      const s = fx.mistSprites[i];
      const pulse = Math.sin(time * 2.2 + i * 1.7);
      s.material.opacity = 0.58 + pulse * 0.16;
      s.scale.set(2.3 + pulse * 0.25, 1.5 + pulse * 0.15, 1);
    }

    for (let i = 0; i < fx.splashRings.length; i++) {
      const ring = fx.splashRings[i];
      const phase = ((time * 1.4 + (ring.userData.phaseOffset || 0) / (Math.PI * 2)) % 1);
      ring.scale.setScalar(0.55 + phase * 1.15);
      (ring.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.78;
    }

    for (let i = 0; i < fx.swayProps.length; i++) {
      fx.swayProps[i].rotation.z = Math.sin(time * 2.1 + i * 1.37) * 0.095;
    }

    if (fx.windmills) {
      for (let i = 0; i < fx.windmills.length; i++) {
        fx.windmills[i].rotation.z = time * (1.25 + (i % 2) * 0.35);
      }
    }
  }

  private createProjectileMesh(pr: Projectile): THREE.Group {
    const g = new THREE.Group();
    if (pr.kind === 'slash') {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.12, 10, 20, Math.PI * 0.88),
        new THREE.MeshBasicMaterial({
          color: 0xffed94,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      arc.rotation.z = -Math.PI * 0.44;
      g.add(arc);
      const glow = new THREE.Mesh(
        new THREE.TorusGeometry(0.7, 0.24, 8, 18, Math.PI * 0.78),
        new THREE.MeshBasicMaterial({
          color: 0xff9a1f,
          transparent: true,
          opacity: 0.5,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glow.rotation.z = -Math.PI * 0.39;
      g.add(glow);
    } else if (pr.kind === 'orb') {
      g.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 12, 10),
          new THREE.MeshBasicMaterial({ color: pr.color || 0xd166ff })
        )
      );
    } else if (pr.kind === 'tornado' || pr.kind === 'gust') {
      const tw = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 1.35, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: pr.kind === 'gust' ? 0xffeb99 : 0x70f5ff,
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        })
      );
      tw.rotation.x = Math.PI;
      g.add(tw);
    } else if (pr.kind === 'prism_beam') {
      g.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.34, 10, 8),
          new THREE.MeshBasicMaterial({ color: 0xff70ff })
        )
      );
    } else if (pr.kind === 'boulder') {
      g.add(
        new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.48, 0),
          new THREE.MeshStandardMaterial({
            map: this.textures.rock,
            bumpMap: this.textures.rockBump,
            bumpScale: 0.05,
            roughness: 0.88,
            flatShading: true,
          })
        )
      );
    } else {
      const sw = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 1.1, 8),
        new THREE.MeshBasicMaterial({ color: 0xff7040 })
      );
      g.add(sw);
    }
    return g;
  }

  private animateCloudsAndDust(time: number, camX: number): void {
    this.cloudGroup.position.x = camX * 0.82;
    this.cloudGroup.children.forEach((cg, idx) => {
      cg.position.x = ((((idx * 10 + time * (0.6 + (idx % 3) * 0.25)) % 190) + 190) % 190) - 95;
    });
    this.dustPoints.position.set(camX, Math.sin(time * 0.5) * 0.4, 0);
    this.starPoints.position.set(camX * 0.94, 0, 0);
  }

  public dispose(): void {
    window.clearTimeout(this.frameTimer);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    disposeObject3D(this.scene, this.sharedGeoSet);
    this.sharedEnemyGeos.dispose();
    this.textures.dispose();
    this.pmremEnv.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
