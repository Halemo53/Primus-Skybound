import * as THREE from 'three';
import { createHexShape } from './owlModel';
import type { Enemy } from '../types';
import type { ProceduralTextures } from '../textures';

export interface SharedEnemyGeometries {
  wispCore: THREE.SphereGeometry;
  wispMask: THREE.ExtrudeGeometry;
  wispHorn: THREE.ConeGeometry;
  wispEmber: THREE.OctahedronGeometry;
  wispAura: THREE.TorusGeometry;
  golemTorso: THREE.BoxGeometry;
  golemHead: THREE.BoxGeometry;
  golemShoulder: THREE.DodecahedronGeometry;
  golemFist: THREE.BoxGeometry;
  golemMoss: THREE.SphereGeometry;
  batBody: THREE.SphereGeometry;
  batWing: THREE.ExtrudeGeometry;
  batHorn: THREE.ConeGeometry;
  batTail: THREE.ConeGeometry;
  sentinelRing: THREE.TorusGeometry;
  sentinelCore: THREE.OctahedronGeometry;
  sentinelCap: THREE.CylinderGeometry;
  eyeSmall: THREE.SphereGeometry;
  slamWarnRing: THREE.RingGeometry;
  hpBarBg: THREE.PlaneGeometry;
  hpBarFill: THREE.PlaneGeometry;
  dispose: () => void;
}

export function createSharedEnemyGeometries(): SharedEnemyGeometries {
  const maskShape = new THREE.Shape();
  maskShape.moveTo(0, 0.34);
  maskShape.quadraticCurveTo(0.32, 0.3, 0.28, -0.05);
  maskShape.quadraticCurveTo(0.2, -0.34, 0, -0.38);
  maskShape.quadraticCurveTo(-0.2, -0.34, -0.28, -0.05);
  maskShape.quadraticCurveTo(-0.32, 0.3, 0, 0.34);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.08);
  wingShape.quadraticCurveTo(0.35, 0.38, 0.72, 0.22);
  wingShape.quadraticCurveTo(0.55, -0.04, 0.48, -0.2);
  wingShape.quadraticCurveTo(0.26, -0.08, 0.16, -0.22);
  wingShape.quadraticCurveTo(0.06, -0.08, 0, -0.05);
  wingShape.closePath();

  const geos = {
    wispCore: new THREE.SphereGeometry(0.36, 16, 14),
    wispMask: new THREE.ExtrudeGeometry(maskShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.02,
      bevelSegments: 2,
    }),
    wispHorn: new THREE.ConeGeometry(0.08, 0.28, 6),
    wispEmber: new THREE.OctahedronGeometry(0.075, 0),
    wispAura: new THREE.TorusGeometry(0.46, 0.026, 8, 24),
    golemTorso: new THREE.BoxGeometry(0.84, 0.88, 0.64),
    golemHead: new THREE.BoxGeometry(0.62, 0.48, 0.56),
    golemShoulder: new THREE.DodecahedronGeometry(0.34, 0),
    golemFist: new THREE.BoxGeometry(0.34, 0.42, 0.34),
    golemMoss: new THREE.SphereGeometry(0.22, 8, 6),
    batBody: new THREE.SphereGeometry(0.26, 14, 12),
    batWing: new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.02,
      bevelEnabled: false,
    }),
    batHorn: new THREE.ConeGeometry(0.055, 0.2, 6),
    batTail: new THREE.ConeGeometry(0.045, 0.44, 6),
    sentinelRing: new THREE.TorusGeometry(0.44, 0.075, 8, 18),
    sentinelCore: new THREE.OctahedronGeometry(0.28, 0),
    sentinelCap: new THREE.CylinderGeometry(0.24, 0.32, 0.2, 8),
    eyeSmall: new THREE.SphereGeometry(0.068, 8, 8),
    slamWarnRing: new THREE.RingGeometry(0.32, 0.78, 28),
    hpBarBg: new THREE.PlaneGeometry(1.1, 0.14),
    hpBarFill: new THREE.PlaneGeometry(1.02, 0.08),
  };

  return {
    ...geos,
    dispose: () => {
      Object.values(geos).forEach((g) => g.dispose());
    },
  };
}

export interface EnemyRig {
  kind: Enemy['kind'];
  root: THREE.Group;
  bodyPivot: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  coreMat?: THREE.MeshStandardMaterial;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  // Archetype-specific articulated sub-parts
  emberRing?: THREE.Group;
  armLeft?: THREE.Group;
  armRight?: THREE.Group;
  slamWarn?: THREE.Mesh;
  wingLeft?: THREE.Group;
  wingRight?: THREE.Group;
  glintOrb?: THREE.Mesh;
  rings?: THREE.Mesh[];
}

export function buildEnemyRig(
  e: Enemy,
  shared: SharedEnemyGeometries,
  textures: ProceduralTextures
): EnemyRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Floating 3D billboarded HP bar (hidden at full HP)
  const hpBarGroup = new THREE.Group();
  const barY = e.kind === 'knight' || e.kind === 'sentinel' ? 1.82 : 0.92;
  hpBarGroup.position.set(0, barY, 0.1);
  hpBarGroup.visible = false;

  const hpBg = new THREE.Mesh(
    shared.hpBarBg,
    new THREE.MeshBasicMaterial({ color: 0x160e24, transparent: true, opacity: 0.85, depthTest: false })
  );
  hpBarGroup.add(hpBg);

  const hpFillMesh = new THREE.Mesh(
    shared.hpBarFill,
    new THREE.MeshBasicMaterial({ color: 0xff5a6e, depthTest: false })
  );
  hpFillMesh.position.z = 0.01;
  hpBarGroup.add(hpFillMesh);
  root.add(hpBarGroup);

  // ---------------------------------------------------------------------------
  // 1. GLOAM WISP (Floating Shadow Spirit)
  // ---------------------------------------------------------------------------
  if (e.kind === 'wisp') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x2f1c54,
      emissive: 0x45187a,
      emissiveIntensity: 0.8,
      roughness: 0.45,
    });
    const core = new THREE.Mesh(shared.wispCore, bodyMat);
    core.castShadow = true;
    bodyPivot.add(core);

    const aura = new THREE.Mesh(
      shared.wispAura,
      new THREE.MeshBasicMaterial({ color: 0xb05cff, transparent: true, opacity: 0.45 })
    );
    aura.rotation.x = 1.15;
    bodyPivot.add(aura);

    // Carved floating cracked obsidian mask
    const maskMat = new THREE.MeshStandardMaterial({
      color: 0x241d2e,
      map: textures.stone,
      roughness: 0.72,
    });
    const mask = new THREE.Mesh(shared.wispMask, maskMat);
    mask.position.set(0, 0.0, 0.3);
    mask.castShadow = true;
    bodyPivot.add(mask);

    // Glowing magenta/violet eyes
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xff80ff,
      emissive: 0xe62eff,
      emissiveIntensity: 2.0,
      toneMapped: false,
    });
    [-0.11, 0.11].forEach((ex) => {
      const eye = new THREE.Mesh(shared.eyeSmall, eyeMat);
      eye.scale.set(1.1, 0.75, 0.6);
      eye.position.set(ex, 0.05, 0.4);
      bodyPivot.add(eye);
    });

    // Shadowy crown horns
    [-1, 0, 1].forEach((side) => {
      const horn = new THREE.Mesh(shared.wispHorn, bodyMat);
      horn.position.set(side * 0.16, 0.4 + (side === 0 ? 0.08 : 0), 0.15);
      horn.rotation.z = side * -0.35;
      bodyPivot.add(horn);
    });

    // Orbiting dark violet embers
    const emberRing = new THREE.Group();
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xc266ff,
      emissive: 0x9924ff,
      emissiveIntensity: 1.8,
      toneMapped: false,
    });
    for (let i = 0; i < 3; i++) {
      const ang = (Math.PI * 2 * i) / 3;
      const emb = new THREE.Mesh(shared.wispEmber, emberMat);
      emb.position.set(Math.cos(ang) * 0.56, Math.sin(ang) * 0.15, Math.sin(ang) * 0.56);
      emberRing.add(emb);
    }
    bodyPivot.add(emberRing);

    return { kind: 'wisp', root, bodyPivot, bodyMat, coreMat: emberMat, hpBarGroup, hpFillMesh, emberRing };
  }

  // ---------------------------------------------------------------------------
  // 2. OBSIDIAN SKY-STALKER (Aerial Shadow Gargoyle/Bat)
  // ---------------------------------------------------------------------------
  if (e.kind === 'bat') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x262c3d,
      emissive: 0x2c1147,
      emissiveIntensity: 0.45,
      roughness: 0.48,
      metalness: 0.25,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x9b4dff,
      emissive: 0x6b1cd9,
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });

    const torso = new THREE.Mesh(shared.batBody, bodyMat);
    torso.scale.set(0.95, 1.05, 1.25);
    torso.castShadow = true;
    bodyPivot.add(torso);

    // Horns
    [-1, 1].forEach((s) => {
      const horn = new THREE.Mesh(shared.batHorn, bodyMat);
      horn.position.set(s * 0.14, 0.25, 0.15);
      horn.rotation.z = s * -0.45;
      horn.rotation.x = 0.25;
      bodyPivot.add(horn);
    });

    // Glowing amber-red eyes
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xffaa44,
      emissive: 0xff3b1f,
      emissiveIntensity: 2.0,
      toneMapped: false,
    });
    [-0.1, 0.1].forEach((ex) => {
      const eye = new THREE.Mesh(shared.eyeSmall, eyeMat);
      eye.scale.set(0.8, 0.65, 0.7);
      eye.position.set(ex, 0.06, 0.29);
      bodyPivot.add(eye);
    });

    // Articulated flapping energy wings
    const wingLeft = new THREE.Group();
    wingLeft.position.set(-0.2, 0.06, 0);
    const wlMesh = new THREE.Mesh(shared.batWing, wingMat);
    wlMesh.scale.x = -1;
    wingLeft.add(wlMesh);
    bodyPivot.add(wingLeft);

    const wingRight = new THREE.Group();
    wingRight.position.set(0.2, 0.06, 0);
    const wrMesh = new THREE.Mesh(shared.batWing, wingMat);
    wingRight.add(wrMesh);
    bodyPivot.add(wingRight);

    // Tail streamer
    const tail = new THREE.Mesh(shared.batTail, wingMat);
    tail.rotation.x = -Math.PI * 0.6;
    tail.position.set(0, -0.1, -0.42);
    bodyPivot.add(tail);

    // Swoop warning glint
    const glintOrb = new THREE.Mesh(
      shared.eyeSmall,
      new THREE.MeshBasicMaterial({ color: 0xffd266, transparent: true, opacity: 0 })
    );
    glintOrb.scale.setScalar(2.6);
    glintOrb.position.set(0, 0.08, 0.38);
    bodyPivot.add(glintOrb);

    return {
      kind: 'bat',
      root,
      bodyPivot,
      bodyMat,
      coreMat: wingMat,
      hpBarGroup,
      hpFillMesh,
      wingLeft,
      wingRight,
      glintOrb,
    };
  }

  // ---------------------------------------------------------------------------
  // 3. CURSED RUNE SENTINEL (Floating Ranged Totem)
  // ---------------------------------------------------------------------------
  if (e.kind === 'sentinel') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x353947,
      map: textures.golemStone,
      bumpMap: textures.stoneBump,
      bumpScale: 0.045,
      emissive: 0x58149c,
      emissiveIntensity: 0.45,
      roughness: 0.68,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xd070ff,
      emissive: 0xa22bff,
      emissiveIntensity: 1.8,
      roughness: 0.15,
      toneMapped: false,
    });

    const core = new THREE.Mesh(shared.sentinelCore, coreMat);
    core.position.y = 0.78;
    core.scale.set(1, 1.35, 1);
    bodyPivot.add(core);

    const topCap = new THREE.Mesh(shared.sentinelCap, bodyMat);
    topCap.position.y = 1.48;
    topCap.castShadow = true;
    bodyPivot.add(topCap);

    const botCap = new THREE.Mesh(shared.sentinelCap, bodyMat);
    botCap.rotation.x = Math.PI;
    botCap.position.y = 0.12;
    botCap.castShadow = true;
    bodyPivot.add(botCap);

    const rings: THREE.Mesh[] = [];
    [0.52, 0.78, 1.06].forEach((ry, idx) => {
      const ring = new THREE.Mesh(shared.sentinelRing, bodyMat);
      ring.rotation.x = Math.PI * 0.5 + (idx - 1) * 0.18;
      ring.position.y = ry;
      ring.scale.setScalar(0.85 + (idx === 1 ? 0.22 : 0));
      ring.castShadow = true;
      bodyPivot.add(ring);
      rings.push(ring);
    });

    return {
      kind: 'sentinel',
      root,
      bodyPivot,
      bodyMat,
      coreMat,
      hpBarGroup,
      hpFillMesh,
      rings,
    };
  }

  // ---------------------------------------------------------------------------
  // 4. CORRUPTED MOSS GOLEM (Armored Ground Patroller)
  // ---------------------------------------------------------------------------
  const bodyMat = new THREE.MeshStandardMaterial({
    map: textures.golemStone,
    bumpMap: textures.stoneBump,
    bumpScale: 0.055,
    emissive: 0x9e36ff,
    emissiveMap: textures.golemRunesEmissive,
    emissiveIntensity: 1.35,
    roughness: 0.74,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    roughness: 0.85,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xd070ff,
    emissive: 0xa028ff,
    emissiveIntensity: 1.8,
    toneMapped: false,
  });

  const torso = new THREE.Mesh(shared.golemTorso, bodyMat);
  torso.position.y = 0.56;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Glowing corrupted chest rune core
  const chestCore = new THREE.Mesh(
    new THREE.ExtrudeGeometry(createHexShape(0.18), { depth: 0.06, bevelEnabled: false }),
    coreMat
  );
  chestCore.position.set(0, 0.58, 0.3);
  bodyPivot.add(chestCore);

  // Broad rocky shoulders + moss caps
  [-0.5, 0.5].forEach((sx) => {
    const sh = new THREE.Mesh(shared.golemShoulder, bodyMat);
    sh.position.set(sx, 0.94, 0);
    sh.castShadow = true;
    bodyPivot.add(sh);

    const moss = new THREE.Mesh(shared.golemMoss, mossMat);
    moss.scale.set(1.2, 0.55, 1.0);
    moss.position.set(sx, 1.18, 0);
    bodyPivot.add(moss);
  });

  // Head + mossy brow + glowing eyes
  const head = new THREE.Mesh(shared.golemHead, bodyMat);
  head.position.set(0, 1.24, 0.04);
  head.castShadow = true;
  bodyPivot.add(head);

  const browMoss = new THREE.Mesh(shared.golemMoss, mossMat);
  browMoss.scale.set(1.45, 0.45, 1.1);
  browMoss.position.set(0, 1.48, 0.08);
  bodyPivot.add(browMoss);

  [-0.14, 0.14].forEach((ex) => {
    const eye = new THREE.Mesh(shared.eyeSmall, coreMat);
    eye.position.set(ex, 1.24, 0.32);
    bodyPivot.add(eye);
  });

  // Heavy boxy stone fists
  const armLeft = new THREE.Group();
  armLeft.position.set(-0.62, 0.62, 0.12);
  const fL = new THREE.Mesh(shared.golemFist, bodyMat);
  fL.castShadow = true;
  armLeft.add(fL);
  bodyPivot.add(armLeft);

  const armRight = new THREE.Group();
  armRight.position.set(0.62, 0.62, 0.12);
  const fR = new THREE.Mesh(shared.golemFist, bodyMat);
  fR.castShadow = true;
  armRight.add(fR);
  bodyPivot.add(armRight);

  // Red-violet ground slam telegraph glow ring
  const slamWarn = new THREE.Mesh(
    shared.slamWarnRing,
    new THREE.MeshBasicMaterial({
      color: 0xff3b94,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  slamWarn.rotation.x = -Math.PI * 0.5;
  slamWarn.position.set(0, 0.04, 0);
  root.add(slamWarn);

  return {
    kind: 'knight',
    root,
    bodyPivot,
    bodyMat,
    coreMat,
    hpBarGroup,
    hpFillMesh,
    armLeft,
    armRight,
    slamWarn,
  };
}

// =============================================================================
// STAGE 5 BOSS: THE CORRUPTED STONE COLOSSUS
// =============================================================================
export interface BossRig {
  root: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshStandardMaterial;
  armLeft: THREE.Group;
  armRight: THREE.Group;
  pauldronLeft: THREE.Group;
  pauldronRight: THREE.Group;
  targetZone: THREE.Mesh;
  shockwaveRing: THREE.Mesh;
}

export function buildBossColossus(textures: ProceduralTextures): BossRig {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    map: textures.golemStone,
    bumpMap: textures.stoneBump,
    bumpScale: 0.065,
    emissive: 0x9933ff,
    emissiveMap: textures.golemRunesEmissive,
    emissiveIntensity: 1.25,
    roughness: 0.72,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    bumpMap: textures.grassBump,
    bumpScale: 0.03,
    roughness: 0.82,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xc26bff,
    emissive: 0x9933ff,
    emissiveIntensity: 2.0,
    roughness: 0.18,
    toneMapped: false,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xff5a47,
    emissive: 0xff2f1a,
    emissiveIntensity: 2.0,
    toneMapped: false,
  });

  // Massive carved stone torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.85, 1.95), bodyMat);
  torso.position.y = 1.65;
  torso.castShadow = true;
  torso.receiveShadow = true;
  root.add(torso);

  // Giant pulsing corrupted crystal hex core
  const core = new THREE.Mesh(
    new THREE.ExtrudeGeometry(createHexShape(0.62), {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.05,
    }),
    coreMat
  );
  core.position.set(0, 1.68, 0.92);
  root.add(core);

  // Floating rotating runic shoulder pauldrons
  const buildPauldron = (side: -1 | 1) => {
    const pg = new THREE.Group();
    pg.position.set(side * 1.68, 3.1, 0);
    const slab = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), bodyMat);
    slab.scale.set(1.25, 0.75, 1.15);
    slab.castShadow = true;
    pg.add(slab);
    const moss = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 1.05), mossMat);
    moss.position.y = 0.45;
    pg.add(moss);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.06, 8, 18), coreMat);
    ring.rotation.x = Math.PI * 0.5;
    pg.add(ring);
    return pg;
  };
  const pauldronLeft = buildPauldron(-1);
  root.add(pauldronLeft);
  const pauldronRight = buildPauldron(1);
  root.add(pauldronRight);

  // Horned stone crown head
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.02, 1.28), bodyMat);
  head.position.set(0, 3.55, 0.22);
  head.castShadow = true;
  root.add(head);

  [-0.58, 0, 0.58].forEach((hx, idx) => {
    const crownHorn = new THREE.Mesh(new THREE.ConeGeometry(0.18, idx === 1 ? 0.75 : 0.56, 6), bodyMat);
    crownHorn.position.set(hx, 4.3, 0.24);
    crownHorn.rotation.z = hx * -0.3;
    root.add(crownHorn);
  });

  [-0.34, 0.34].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), eyeMat);
    eye.position.set(ex, 3.58, 0.85);
    root.add(eye);
  });

  // Two independent floating giant stone gauntlets
  const buildGauntlet = (side: -1 | 1) => {
    const ag = new THREE.Group();
    const fist = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.26, 1.12), bodyMat);
    fist.castShadow = true;
    ag.add(fist);
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.18, 1.18), coreMat);
    knuckle.position.y = -0.36;
    ag.add(knuckle);
    ag.position.set(side * 2.15, 1.55, 0.25);
    return ag;
  };
  const armLeft = buildGauntlet(-1);
  root.add(armLeft);
  const armRight = buildGauntlet(1);
  root.add(armRight);

  // Visible red-gold floor target zone during slam telegraph
  const targetZone = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 2.35, 36),
    new THREE.MeshBasicMaterial({
      color: 0xff5a2a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  targetZone.rotation.x = -Math.PI * 0.5;
  targetZone.position.set(0, 0.05, 0.2);
  root.add(targetZone);

  // Expanding 3D golden-violet shockwave ring on slam impact
  const shockwaveRing = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 2.1, 40),
    new THREE.MeshBasicMaterial({
      color: 0xffcf5c,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  shockwaveRing.rotation.x = -Math.PI * 0.5;
  shockwaveRing.position.set(0, 0.14, 0.2);
  shockwaveRing.visible = false;
  root.add(shockwaveRing);

  return {
    root,
    bodyMat,
    coreMat,
    eyeMat,
    armLeft,
    armRight,
    pauldronLeft,
    pauldronRight,
    targetZone,
    shockwaveRing,
  };
}
