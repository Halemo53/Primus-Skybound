import * as THREE from 'three';
import { createHexShape } from './owlModel';
import type { Coin, Mushroom, Obelisk, Platform } from '../types';
import type { ProceduralTextures } from '../textures';

export const WORLD_SCALE = 0.025; // 40px = 1.0 Three.js unit

function makeRoundedRectShape(w: number, d: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hd = d / 2;
  const rad = Math.min(r, hw * 0.45, hd * 0.45);
  s.moveTo(-hw + rad, -hd);
  s.lineTo(hw - rad, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + rad);
  s.lineTo(hw, hd - rad);
  s.quadraticCurveTo(hw, hd, hw - rad, hd);
  s.lineTo(-hw + rad, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - rad);
  s.lineTo(-hw, -hd + rad);
  s.quadraticCurveTo(-hw, -hd, -hw + rad, -hd);
  return s;
}

function createOrganicCliffGeometry(w: number, h: number, depth: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(1, 0.22, h, 14, 5);
  geo.scale(w * 0.49, 1, depth * 0.47);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const yNorm = (v.y + h * 0.5) / h;
    const n1 = Math.sin(v.x * 2.1 + seed) * Math.cos(v.z * 2.4 - seed);
    const n2 = Math.cos(v.y * 1.9 + v.x * 1.3 + seed * 0.7);
    const amp = (1 - Math.abs(yNorm - 0.5) * 1.4) * 0.26;
    v.x += n1 * amp * (w * 0.14);
    v.z += n2 * amp * (depth * 0.18);
    if (yNorm < 0.12) {
      v.y -= (n1 + 1) * 0.18;
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export interface PlatformFxRefs {
  mistSprites: THREE.Sprite[];
  splashRings: THREE.Mesh[];
  swayProps: THREE.Object3D[];
  windmills?: THREE.Object3D[];
  phasePlatforms?: Map<string, { group: THREE.Group; mats: THREE.MeshStandardMaterial[] }>;
}

export function buildPlatformGroup(
  p: Platform,
  textures: ProceduralTextures,
  fx: PlatformFxRefs
): THREE.Group {
  const g = new THREE.Group();
  const w = p.w * WORLD_SCALE;
  const h = p.h * WORLD_SCALE;
  const biome = p.biome ?? 1;
  const depth = p.kind === 'bridge' || p.kind === 'phase' ? 2.2 : p.kind === 'citadel' || p.kind === 'temple' ? 4.5 : 3.35;
  const seed = p.decorSeed || 17;

  const topMap =
    biome === 2
      ? textures.sandGrass
      : biome === 3
      ? textures.twilightTop
      : biome === 4
      ? textures.marbleGold
      : textures.grass;
  const cliffMap =
    biome === 2
      ? textures.sandRock
      : biome === 3
      ? textures.twilightCrystal
      : textures.rock;
  const stoneTint =
    biome === 2 ? 0xe8c796 : biome === 3 ? 0x624d8c : biome === 4 ? 0xf5f0df : 0xffffff;
  const vineColor =
    biome === 2 ? 0xb59a45 : biome === 3 ? 0x9b66ff : biome === 4 ? 0x4ee6a8 : 0x56bd40;

  // Top surface is flush at local y = 0
  g.position.set((p.x + p.w / 2) * WORLD_SCALE, -p.y * WORLD_SCALE, 0);

  if (p.kind === 'phase') {
    const pGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(w, 2.25, 0.34), {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.12,
      bevelSegments: 3,
    });
    pGeo.rotateX(Math.PI / 2);
    const slabMat = new THREE.MeshStandardMaterial({
      color: biome === 4 ? 0x99ffe0 : 0xc68aff,
      emissive: biome === 4 ? 0x1fc496 : 0x7b2cff,
      emissiveIntensity: 0.72,
      roughness: 0.25,
      metalness: 0.18,
      transparent: true,
      opacity: 0.92,
    });
    const slab = new THREE.Mesh(pGeo, slabMat);
    slab.position.y = -0.14;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);

    const rimMat = new THREE.MeshStandardMaterial({
      color: biome === 4 ? 0xd9ffef : 0xf0d6ff,
      emissive: biome === 4 ? 0x5effc7 : 0xc76bff,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    const rim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.12, 2.38), rimMat);
    rim.position.y = -0.35;
    g.add(rim);

    fx.phasePlatforms?.set(p.id, { group: g, mats: [slabMat, rimMat] });
    return g;
  }

  if (p.kind === 'bridge') {
    const slabGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(w, depth, 0.28), {
      depth: Math.max(0.28, h * 0.65),
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.12,
      bevelSegments: 3,
    });
    slabGeo.rotateX(Math.PI / 2);
    const slab = new THREE.Mesh(
      slabGeo,
      new THREE.MeshStandardMaterial({
        color: stoneTint,
        map: textures.stone,
        bumpMap: textures.stoneBump,
        bumpScale: 0.04,
        roughness: 0.74,
        envMapIntensity: 0.3,
      })
    );
    slab.position.y = -0.14;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);

    const grassCapGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(w - 0.1, depth - 0.1, 0.22), {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 3,
    });
    grassCapGeo.rotateX(Math.PI / 2);
    const grassCap = new THREE.Mesh(
      grassCapGeo,
      new THREE.MeshStandardMaterial({
        map: topMap,
        bumpMap: textures.grassBump,
        bumpScale: 0.03,
        roughness: 0.8,
        envMapIntensity: 0.25,
      })
    );
    grassCap.position.y = -0.02;
    grassCap.receiveShadow = true;
    g.add(grassCap);
    return g;
  }

  if (p.kind === 'moving') {
    const mGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(w, 2.35, 0.35), {
      depth: 0.45,
      bevelEnabled: true,
      bevelThickness: 0.16,
      bevelSize: 0.14,
      bevelSegments: 3,
    });
    mGeo.rotateX(Math.PI / 2);
    const mMesh = new THREE.Mesh(
      mGeo,
      new THREE.MeshStandardMaterial({
        color: 0xd0daea,
        map: textures.stone,
        bumpMap: textures.stoneBump,
        bumpScale: 0.04,
        roughness: 0.62,
      })
    );
    mMesh.position.y = -0.16;
    mMesh.castShadow = true;
    mMesh.receiveShadow = true;
    g.add(mMesh);

    const glowRing = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.72, 0.14, 2.46),
      new THREE.MeshStandardMaterial({
        color: 0x70f0ff,
        emissive: 0x1fc9ff,
        emissiveIntensity: 1.8,
        toneMapped: false,
      })
    );
    glowRing.position.y = -0.58;
    g.add(glowRing);

    const capGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(w + 0.08, 2.42, 0.36), {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 3,
    });
    capGeo.rotateX(Math.PI / 2);
    const cap = new THREE.Mesh(
      capGeo,
      new THREE.MeshStandardMaterial({
        map: topMap,
        bumpMap: textures.grassBump,
        bumpScale: 0.03,
        roughness: 0.8,
      })
    );
    cap.position.y = -0.01;
    cap.receiveShadow = true;
    g.add(cap);
    return g;
  }

  if (p.kind === 'crumble') {
    const cGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(w, 2.25, 0.3), {
      depth: 0.55,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.12,
      bevelSegments: 3,
    });
    cGeo.rotateX(Math.PI / 2);
    const cMesh = new THREE.Mesh(
      cGeo,
      new THREE.MeshStandardMaterial({
        color: biome === 3 ? 0x9b86c7 : biome === 4 ? 0xf0ebd8 : 0xdccbb0,
        map: textures.stone,
        bumpMap: textures.stoneBump,
        bumpScale: 0.055,
        roughness: 0.84,
      })
    );
    cMesh.position.y = -0.14;
    cMesh.castShadow = true;
    cMesh.receiveShadow = true;
    g.add(cMesh);
    return g;
  }

  // ---- LUSH ORGANIC FLOATING SKY ISLAND / PILLAR / CITADEL / TEMPLE ----
  const isCitadel = p.kind === 'citadel' || p.kind === 'temple';

  const cushionGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(w + 0.16, depth + 0.16, 0.65), {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.18,
    bevelSegments: 4,
  });
  cushionGeo.rotateX(Math.PI / 2);
  const cushionMat = new THREE.MeshStandardMaterial({
    map: p.kind === 'temple' ? textures.marbleGold : isCitadel ? textures.flagstone : topMap,
    bumpMap: isCitadel ? textures.flagstoneBump : textures.grassBump,
    bumpScale: isCitadel ? 0.045 : 0.035,
    roughness: isCitadel ? 0.64 : 0.78,
    metalness: p.kind === 'temple' ? 0.08 : 0.02,
    envMapIntensity: 0.28,
  });
  const cushion = new THREE.Mesh(cushionGeo, cushionMat);
  cushion.position.y = -0.08;
  cushion.castShadow = true;
  cushion.receiveShadow = true;
  g.add(cushion);

  // Sculpted organic rocky cliff underside with rock strata bump map
  const rockMat = new THREE.MeshStandardMaterial({
    map: cliffMap,
    bumpMap: textures.rockBump,
    bumpScale: 0.065,
    color: p.kind === 'temple' ? 0xcfd6c8 : isCitadel ? 0xa3a8b5 : biome === 2 ? 0xd99e6c : biome === 3 ? 0x6e54a3 : 0xc7a073,
    roughness: 0.88,
    flatShading: true,
    envMapIntensity: 0.25,
  });
  const cliff = new THREE.Mesh(createOrganicCliffGeometry(w, h, depth, seed), rockMat);
  cliff.position.y = -0.45 - h * 0.5;
  cliff.castShadow = true;
  cliff.receiveShadow = true;
  g.add(cliff);

  // Accent rock clusters clinging to underside
  const ocGeo = new THREE.DodecahedronGeometry(0.58, 1);
  [-0.36, 0.34].forEach((frac, idx) => {
    const oc = new THREE.Mesh(ocGeo, rockMat);
    oc.scale.set(1.35, 0.9 + idx * 0.2, 1.05);
    oc.position.set(w * frac, -1.05 - idx * 0.3, depth * 0.33);
    g.add(oc);
  });

  // Curved hanging vines / sacred glowing roots along front rim
  const vineMat = new THREE.MeshStandardMaterial({
    color: vineColor,
    emissive: p.kind === 'temple' ? 0x168a5c : biome === 3 ? 0x451299 : 0x000000,
    emissiveIntensity: p.kind === 'temple' ? 0.65 : biome === 3 ? 0.55 : 0,
    roughness: 0.72,
  });
  const vineCount = Math.max(2, Math.floor(w / 1.8));
  for (let i = 0; i < vineCount; i++) {
    const vx = -w * 0.4 + (i / Math.max(1, vineCount - 1)) * w * 0.8;
    const vl = 0.65 + ((i * 29 + seed) % 9) * 0.14;
    const vCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.08, -vl * 0.5, 0.03),
      new THREE.Vector3(-0.04, -vl, -0.02),
    ]);
    const vine = new THREE.Mesh(new THREE.TubeGeometry(vCurve, 8, 0.032, 5, false), vineMat);
    vine.position.set(vx, -0.35, depth * 0.55);
    g.add(vine);
    fx.swayProps.push(vine);
  }

  // Swaying 3D Grass Tufts & 5-petal Wildflowers
  if (!isCitadel) {
    const petalCols = [0xb26ef5, 0x5bb2ff, 0xfffdf0];
    const flowerCount = Math.max(3, Math.floor(w / 1.85));
    for (let i = 0; i < flowerCount; i++) {
      const fxPos = -w * 0.4 + (i / Math.max(1, flowerCount - 1)) * w * 0.8;
      const fzPos = -0.85 + ((i * 19 + seed) % 3) * 0.82;

      const flowerGroup = new THREE.Group();
      flowerGroup.position.set(fxPos, 0.0, fzPos);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 5), vineMat);
      stem.position.y = 0.12;
      flowerGroup.add(stem);

      const bloom = new THREE.Group();
      bloom.position.y = 0.25;
      const pMat = new THREE.MeshStandardMaterial({ color: petalCols[i % 3], roughness: 0.45 });
      for (let k = 0; k < 5; k++) {
        const pa = (Math.PI * 2 * k) / 5;
        const pet = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), pMat);
        pet.scale.set(1.2, 0.45, 0.9);
        pet.position.set(Math.cos(pa) * 0.065, 0, Math.sin(pa) * 0.065);
        bloom.add(pet);
      }
      const center = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 6, 5),
        new THREE.MeshStandardMaterial({ color: 0xffd84a, roughness: 0.35 })
      );
      bloom.add(center);
      flowerGroup.add(bloom);

      g.add(flowerGroup);
      fx.swayProps.push(flowerGroup);
    }

    // Swaying grass blade tufts near edges
    const tuftCount = Math.max(2, Math.floor(w / 2.6));
    const tuftGeo = new THREE.ConeGeometry(0.045, 0.28, 4);
    for (let i = 0; i < tuftCount; i++) {
      const tx = -w * 0.42 + ((i + 0.5) / tuftCount) * w * 0.84;
      const tz = i % 2 === 0 ? depth * 0.46 : -depth * 0.42;
      const tuft = new THREE.Group();
      tuft.position.set(tx, 0.02, tz);
      [-0.06, 0, 0.06].forEach((ox, bi) => {
        const blade = new THREE.Mesh(tuftGeo, vineMat);
        blade.position.set(ox, 0.12, 0);
        blade.rotation.z = (bi - 1) * -0.25;
        tuft.add(blade);
      });
      g.add(tuft);
      fx.swayProps.push(tuft);
    }

    // Small rounded foliage bushes on the back edge
    if (w > 4.8) {
      const bushMat = new THREE.MeshStandardMaterial({ color: 0x4fb83d, roughness: 0.78 });
      [-w * 0.38, w * 0.38].forEach((bx) => {
        const bg = new THREE.Group();
        bg.position.set(bx, 0.24, -depth * 0.42);
        [
          [0, 0.12, 0, 0.36],
          [-0.24, 0.04, 0.08, 0.26],
          [0.24, 0.05, 0.06, 0.27],
        ].forEach(([lx, ly, lz, lr]) => {
          const lobe = new THREE.Mesh(new THREE.SphereGeometry(lr, 10, 8), bushMat);
          lobe.position.set(lx, ly, lz);
          lobe.castShadow = true;
          bg.add(lobe);
        });
        g.add(bg);
      });
    }
  }

  // Ancient Weathered Stone Pillars
  if (p.hasRuin) {
    const ruinMat = new THREE.MeshStandardMaterial({
      color: stoneTint,
      map: textures.stone,
      bumpMap: textures.stoneBump,
      bumpScale: 0.045,
      roughness: 0.78,
      envMapIntensity: 0.28,
    });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.35, 0.62), ruinMat);
    p1.position.set(-w * 0.32, 1.18, -depth * 0.34);
    p1.castShadow = true;
    p1.receiveShadow = true;
    g.add(p1);
    const cap1 = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.26, 0.84), ruinMat);
    cap1.position.set(-w * 0.32, 2.42, -depth * 0.34);
    g.add(cap1);

    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.35, 0.54), ruinMat);
    p2.position.set(-w * 0.2, 0.68, -depth * 0.31);
    p2.castShadow = true;
    g.add(p2);
  }

  // Ancient Broken Arch
  if (p.hasArch) {
    const archMat = new THREE.MeshStandardMaterial({
      color: stoneTint,
      map: textures.stone,
      bumpMap: textures.stoneBump,
      bumpScale: 0.045,
      roughness: 0.76,
      envMapIntensity: 0.28,
    });
    const ax = w * 0.16;
    const az = -depth * 0.34;
    const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.8, 0.58), archMat);
    leftP.position.set(ax - 1.15, 1.4, az);
    leftP.castShadow = true;
    g.add(leftP);
    const rightP = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.8, 0.58), archMat);
    rightP.position.set(ax + 1.15, 1.4, az);
    rightP.castShadow = true;
    g.add(rightP);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 0.74), archMat);
    lintel.position.set(ax, 3.0, az);
    lintel.castShadow = true;
    g.add(lintel);
    const mossCap = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.18, 0.78),
      new THREE.MeshStandardMaterial({ map: topMap, bumpMap: textures.grassBump, bumpScale: 0.03, roughness: 0.8 })
    );
    mossCap.position.set(ax - 0.5, 3.3, az);
    g.add(mossCap);
  }

  // World 2 Spinning Windmill Tower
  if (p.hasWindmill) {
    const wmGroup = new THREE.Group();
    wmGroup.position.set(-w * 0.22, 0, -depth * 0.36);

    const towerMat = new THREE.MeshStandardMaterial({ color: 0xe8c796, map: textures.stone, roughness: 0.74 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xc9542b, roughness: 0.55 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7d4c24, roughness: 0.72 });
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xfff5de, roughness: 0.65, side: THREE.DoubleSide });

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.86, 3.4, 10), towerMat);
    tower.position.y = 1.7;
    tower.castShadow = true;
    wmGroup.add(tower);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.84, 1.15, 10), roofMat);
    roof.position.y = 3.92;
    roof.castShadow = true;
    wmGroup.add(roof);

    const rotor = new THREE.Group();
    rotor.position.set(0, 2.85, 0.72);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.24, 10), woodMat);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);

    for (let s = 0; s < 4; s++) {
      const bladePivot = new THREE.Group();
      bladePivot.rotation.z = (Math.PI / 2) * s;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.25, 0.08), woodMat);
      spar.position.y = 1.12;
      bladePivot.add(spar);

      const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 1.65), sailMat);
      sail.position.set(0.28, 1.25, 0.03);
      bladePivot.add(sail);
      rotor.add(bladePivot);
    }
    wmGroup.add(rotor);
    g.add(wmGroup);
    fx.windmills?.push(rotor);
  }

  // World 3 Glowing Amethyst & Cyan Crystal Clusters
  if (p.hasCrystals) {
    const cColors = [0xb366ff, 0x5ceeff, 0xe875ff];
    const cCount = Math.max(2, Math.floor(w / 3.4));
    for (let i = 0; i < cCount; i++) {
      const cx = -w * 0.36 + (i / Math.max(1, cCount - 1)) * w * 0.72;
      const col = cColors[i % cColors.length];
      const cMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.95,
        roughness: 0.16,
        metalness: 0.25,
        toneMapped: false,
      });
      const cluster = new THREE.Group();
      cluster.position.set(cx, 0, -depth * 0.38);
      for (let k = 0; k < 3; k++) {
        const ch = 0.55 + ((i + k) % 3) * 0.28;
        const shard = new THREE.Mesh(new THREE.ConeGeometry(0.16, ch, 5), cMat);
        shard.position.set((k - 1) * 0.16, ch * 0.45, (k % 2) * 0.08);
        shard.rotation.z = (k - 1) * -0.26;
        cluster.add(shard);
      }
      g.add(cluster);
    }
  }

  // Translucent 3D Cascading Waterfall with foamy curved lip, rising mist spheres & sparkling splash rings
  if (p.hasWaterfall) {
    const wfOff = (p.waterfallOffset ?? 0.5) - 0.5;
    const wfX = w * wfOff;
    const wfW = 1.45;
    const wfH = h + 7.2;
    const wfMat = new THREE.MeshBasicMaterial({
      map: textures.waterfall,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wfMesh = new THREE.Mesh(new THREE.PlaneGeometry(wfW, wfH), wfMat);
    wfMesh.position.set(wfX, -wfH / 2 + 0.08, depth * 0.56);
    g.add(wfMesh);

    // Foamy white spill lip at top of waterfall
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xeffbff });
    for (let f = -2; f <= 2; f++) {
      const fOrb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), foamMat);
      fOrb.position.set(wfX + f * 0.25, 0.04, depth * 0.54);
      g.add(fOrb);
    }

    // Rising mist puffs & sparkling splash rings at waterfall base
    for (let m = 0; m < 4; m++) {
      const mist = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: textures.softMist,
          transparent: true,
          opacity: 0.7,
          depthWrite: false,
        })
      );
      mist.position.set(wfX + (m - 1.5) * 0.45, -wfH + 1.45 + (m % 2) * 0.35, depth * 0.64);
      mist.scale.set(2.2, 1.45, 1);
      g.add(mist);
      fx.mistSprites.push(mist);
    }

    for (let r = 0; r < 2; r++) {
      const splash = new THREE.Mesh(
        new THREE.PlaneGeometry(2.1, 1.35),
        new THREE.MeshBasicMaterial({
          map: textures.splashRing,
          transparent: true,
          opacity: 0.75,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        })
      );
      splash.rotation.x = -Math.PI * 0.42;
      splash.position.set(wfX, -wfH + 1.15 + r * 0.1, depth * 0.68);
      splash.userData.phaseOffset = r * Math.PI;
      g.add(splash);
      fx.splashRings.push(splash);
    }
  }

  return g;
}

export function buildSacredTreeCitadel(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.rock,
    bumpMap: textures.rockBump,
    bumpScale: 0.06,
    color: 0xa19f98,
    roughness: 0.9,
    flatShading: true,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone,
    bumpMap: textures.stoneBump,
    bumpScale: 0.04,
    color: 0xe1e6f0,
    roughness: 0.72,
  });
  const spireMat = new THREE.MeshStandardMaterial({
    color: 0x4f72a8,
    roughness: 0.48,
    metalness: 0.16,
  });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5434, roughness: 0.88 });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x4fa64a, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ color: 0x67bf58, roughness: 0.76 }),
    new THREE.MeshStandardMaterial({ color: 0x7ed466, roughness: 0.74 }),
  ];

  // Giant Floating Island Base
  const rockCone = new THREE.Mesh(createOrganicCliffGeometry(17.5, 10, 12, 99), rockMat);
  rockCone.position.y = -5.2;
  g.add(rockCone);
  const grassDisk = new THREE.Mesh(
    new THREE.CylinderGeometry(9.0, 8.7, 0.95, 18),
    new THREE.MeshStandardMaterial({ map: textures.grass, bumpMap: textures.grassBump, bumpScale: 0.03, roughness: 0.82 })
  );
  grassDisk.position.y = -0.2;
  g.add(grassDisk);

  // Giant Sacred Tree Trunk
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 2.6, 12.2, 12), trunkMat);
  trunk.position.set(0, 6.4, -1.0);
  g.add(trunk);

  // Luminous Golden Tree Hollow
  const hollow = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe08a })
  );
  hollow.scale.set(0.85, 1.35, 0.4);
  hollow.position.set(-0.2, 4.4, 0.65);
  g.add(hollow);

  // Lush billowing canopy spheres
  const canopyCoords: Array<[number, number, number, number]> = [
    [0, 14.8, -1.0, 4.6],
    [-4.3, 12.8, -0.6, 3.4],
    [4.5, 12.6, -0.8, 3.5],
    [-2.5, 11.4, 1.4, 2.7],
    [2.7, 11.4, 1.3, 2.8],
    [-6.3, 11.2, -1.4, 2.5],
    [6.2, 11.0, -1.4, 2.4],
  ];
  canopyCoords.forEach(([x, y, z, r], i) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), leafMats[i % leafMats.length]);
    puff.scale.set(1.22, 0.82, 0.96);
    puff.position.set(x, y, z);
    g.add(puff);
  });

  // Castle Keep Curtain Wall
  const wall = new THREE.Mesh(new THREE.BoxGeometry(9.8, 3.7, 4.9), stoneMat);
  wall.position.set(0, 1.85, 1.2);
  g.add(wall);

  const towers = [
    [-5.0, 3.7, 1.42, 5.5, 3.3],
    [-2.6, 2.9, 1.02, 4.3, 2.4],
    [2.6, 3.0, 1.02, 4.5, 2.4],
    [5.0, 4.1, 1.48, 6.1, 3.7],
  ];
  towers.forEach(([tx, ty, rad, th, sh]) => {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.9, rad, th, 12), stoneMat);
    cyl.position.set(tx, ty - th * 0.1, 1.6);
    g.add(cyl);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(rad * 1.28, sh, 12), spireMat);
    roof.position.set(tx, ty - th * 0.1 + th * 0.5 + sh * 0.5, 1.6);
    g.add(roof);
  });

  const winMat = new THREE.MeshBasicMaterial({ color: 0xffea9f });
  [-3.8, -1.5, 0, 1.5, 3.8].forEach((wx) => {
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.12), winMat);
    wMesh.position.set(wx, 2.2, 3.7);
    g.add(wMesh);
  });

  return g;
}

export interface ObeliskRig {
  root: THREE.Group;
  capstone: THREE.Mesh;
  runePlane: THREE.Mesh;
  beam: THREE.Mesh;
  light: THREE.PointLight;
}

export function buildObeliskGroup(o: Obelisk, textures: ProceduralTextures): ObeliskRig {
  const root = new THREE.Group();
  root.position.set(o.x * WORLD_SCALE, -o.y * WORLD_SCALE, 0);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.obeliskBand,
    bumpMap: textures.stoneBump,
    bumpScale: 0.045,
    color: 0xb8aa90,
    roughness: 0.72,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: o.kind === 'switch' ? 0x70ecff : 0xffd75e,
    emissive: o.kind === 'switch' ? 0x15b4e8 : 0xf7a414,
    emissiveIntensity: 1.25,
    roughness: 0.22,
    metalness: 0.65,
    toneMapped: false,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.36, 1.56), stoneMat);
  base.position.y = 0.18;
  base.castShadow = true;
  base.receiveShadow = true;
  root.add(base);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.56, 2.4, 4), stoneMat);
  pillar.rotation.y = Math.PI / 4;
  pillar.position.y = 1.5;
  pillar.castShadow = true;
  root.add(pillar);

  [-0.31, 0.31].forEach((tx) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.95, 0.08), trimMat);
    strip.position.set(tx, 1.48, 0.36);
    root.add(strip);
  });

  const runePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.98),
    new THREE.MeshBasicMaterial({
      map: textures.obeliskRune,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  runePlane.position.set(0, 1.55, 0.44);
  root.add(runePlane);

  const capstone = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), stoneMat);
  capstone.scale.set(1, 1.38, 1);
  capstone.position.y = 3.15;
  capstone.castShadow = true;
  root.add(capstone);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.88, 6.2, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: o.kind === 'switch' ? 0x6ce3ff : 0xffdf6e,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  beam.position.y = 3.1;
  root.add(beam);

  const light = new THREE.PointLight(o.kind === 'switch' ? 0x6ce3ff : 0xffcc4d, 1.1, 8);
  light.position.y = 1.9;
  root.add(light);

  return { root, capstone, runePlane, beam, light };
}

export function buildMushroomGroup(m: Mushroom, textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const w = m.w * WORLD_SCALE;
  g.position.set((m.x + m.w / 2) * WORLD_SCALE, -m.y * WORLD_SCALE, 0);

  if (m.kind === 'cloud_pad') {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xffc857,
      emissiveIntensity: 0.35,
      roughness: 0.55,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x70f0ff,
      emissive: 0x26d4ff,
      emissiveIntensity: 1.25,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(w * 0.44, 0.075, 8, 20), trimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.24;
    g.add(ring);

    [
      [0, 0.46, 0, w * 0.36],
      [-w * 0.26, 0.38, 0.04, w * 0.26],
      [w * 0.26, 0.38, -0.04, w * 0.26],
    ].forEach(([cx, cy, cz, r]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), cloudMat);
      puff.scale.set(1.15, 0.72, 1.0);
      puff.position.set(cx, cy, cz);
      puff.castShadow = true;
      g.add(puff);
    });
    return g;
  }

  const stalk = new THREE.Mesh(
    new THREE.CylinderGeometry(w * 0.2, w * 0.25, 0.72, 14),
    new THREE.MeshStandardMaterial({ color: 0xf7ebd4, roughness: 0.7 })
  );
  stalk.position.y = 0.36;
  stalk.castShadow = true;
  g.add(stalk);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(w * 0.56, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    new THREE.MeshStandardMaterial({ map: textures.mushroomCap, roughness: 0.42 })
  );
  cap.scale.set(1, 0.72, 1);
  cap.position.y = 0.65;
  cap.castShadow = true;
  g.add(cap);
  return g;
}

export function buildChestGroup(): { root: THREE.Group; lid: THREE.Group } {
  const root = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8f4d20, roughness: 0.66 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc83d, roughness: 0.22, metalness: 0.88 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.58, 0.72), woodMat);
  base.position.y = 0.29;
  base.castShadow = true;
  root.add(base);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.76), goldMat);
  trim.position.y = 0.52;
  root.add(trim);

  const lid = new THREE.Group();
  lid.position.set(0, 0.58, -0.36);
  const lidMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 1.06, 12, 1, false, 0, Math.PI),
    woodMat
  );
  lidMesh.rotation.z = Math.PI / 2;
  lidMesh.position.set(0, 0, 0.36);
  lidMesh.castShadow = true;
  lid.add(lidMesh);

  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.08), goldMat);
  clasp.position.set(0, -0.02, 0.72);
  lid.add(clasp);

  root.add(lid);
  return { root, lid };
}

export function buildCollectibleMesh(c: Coin): THREE.Group {
  const g = new THREE.Group();
  g.position.set(c.x * WORLD_SCALE, -c.y * WORLD_SCALE, 0);

  if (c.kind === 'heart') {
    const hShape = new THREE.Shape();
    hShape.moveTo(0, -0.25);
    hShape.bezierCurveTo(-0.34, -0.02, -0.34, 0.32, 0, 0.14);
    hShape.bezierCurveTo(0.34, 0.32, 0.34, -0.02, 0, -0.25);
    const heart = new THREE.Mesh(
      new THREE.ExtrudeGeometry(hShape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3 }),
      new THREE.MeshPhysicalMaterial({ color: 0xff4640, emissive: 0x8a0d0a, emissiveIntensity: 0.45, roughness: 0.16, clearcoat: 1 })
    );
    heart.position.z = -0.06;
    g.add(heart);
    return g;
  }

  if (c.kind === 'star') {
    const sShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i + Math.PI / 2;
      const r = i % 2 === 0 ? 0.5 : 0.23;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) sShape.moveTo(x, y);
      else sShape.lineTo(x, y);
    }
    sShape.closePath();
    const star = new THREE.Mesh(
      new THREE.ExtrudeGeometry(sShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 2 }),
      new THREE.MeshStandardMaterial({ color: 0xffe04a, emissive: 0xffa600, emissiveIntensity: 1.05, roughness: 0.16, metalness: 0.86, toneMapped: false })
    );
    star.position.z = -0.07;
    g.add(star);
    return g;
  }

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd742,
    emissive: 0x8c4d04,
    emissiveIntensity: 0.45,
    roughness: 0.18,
    metalness: 0.88,
  });
  const coinBody = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.095, 22), goldMat);
  coinBody.rotation.x = Math.PI / 2;
  coinBody.castShadow = true;
  g.add(coinBody);

  const hexRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.026, 6, 6),
    new THREE.MeshStandardMaterial({ color: 0xfff3ad, roughness: 0.14, metalness: 0.92 })
  );
  hexRim.position.z = 0.055;
  g.add(hexRim);
  const hexRimBack = hexRim.clone();
  hexRimBack.position.z = -0.055;
  g.add(hexRimBack);

  return g;
}
