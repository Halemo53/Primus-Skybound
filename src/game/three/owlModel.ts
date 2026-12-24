import * as THREE from 'three';
import type { ProceduralTextures } from '../textures';

export function createHexShape(radius: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

/**
 * Sculpts a wide Pixar vinyl-toy owl head with broad rounded cheeks,
 * flat-ish lower chin contour, and gently recessed eye sockets so the
 * huge domed glass eyes sit seamlessly inside the face.
 */
function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.46, 48, 36);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Broaden cheeks & squircle silhouette (width > height)
    v.x *= 1.14;
    v.y *= 0.88;
    v.z *= 0.92;

    // Slightly plump lower cheeks
    if (v.y < 0) {
      const t = Math.min(1, -v.y / 0.4);
      v.x *= 1 + t * 0.05;
      v.y *= 1 - t * 0.08;
    }

    // Smooth recessed eye sockets on the front face at (+-0.212, -0.01)
    if (v.z > 0.12) {
      for (const sx of [-0.212, 0.212]) {
        const dx = v.x - sx;
        const dy = v.y - -0.01;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.22) {
          const k = Math.cos((dist / 0.22) * (Math.PI * 0.5));
          v.z -= k * k * 0.075;
        } else if (dist < 0.27) {
          // Subtle raised vinyl brow/cheek rim around the eye socket
          const rim = Math.sin(((dist - 0.22) / 0.05) * Math.PI);
          v.z += rim * 0.014;
        }
      }
    }

    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tapered curved crest feather built along a 3D spine curve.
 */
function createTaperedFeather(
  pts: THREE.Vector3[],
  baseRadius: number,
  mat: THREE.Material
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts);
  const segs = 20;
  const radSegs = 10;
  const geo = new THREE.TubeGeometry(curve, segs, baseRadius, radSegs, false);
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const vert = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, center);
    // Smooth swell near base then clean rounded tip
    const taper = Math.sin((1 - t * 0.92) * Math.PI * 0.5);
    for (let j = 0; j <= radSegs; j++) {
      const idx = i * (radSegs + 1) + j;
      vert.fromBufferAttribute(pos, idx);
      vert.sub(center).multiplyScalar(taper).add(center);
      pos.setXYZ(idx, vert.x, vert.y, vert.z);
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

export interface OwlHeroRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  wingLeft: THREE.Group;
  wingRight: THREE.Group;
  footLeft: THREE.Group;
  footRight: THREE.Group;
  eyelidLeft: THREE.Mesh;
  eyelidRight: THREE.Mesh;
  coreMaterial: THREE.MeshStandardMaterial;
  dashShield: THREE.Mesh;
  contactShadow: THREE.Mesh;
}

export function buildOwlHero(
  textures: ProceduralTextures,
  isSoftwareGl: boolean
): OwlHeroRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Vibrant Pixar-toy Tangerine Orange Satin Material (deep chroma, zero washout)
  const orangeBodyMat = new THREE.MeshStandardMaterial({
    color: 0xe84f07,
    emissive: 0x240700,
    emissiveIntensity: 0.08,
    roughness: 0.48,
    metalness: 0.0,
    envMapIntensity: 0.1,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.bellyScallops,
    emissive: 0x1e0500,
    emissiveIntensity: 0.06,
    roughness: 0.5,
    metalness: 0.0,
    envMapIntensity: 0.08,
  });
  const jetBlackMat = new THREE.MeshStandardMaterial({
    color: 0x0d0b0a,
    roughness: 0.56,
    metalness: 0.0,
    envMapIntensity: 0.08,
  });
  const glossyPupilMat = new THREE.MeshPhysicalMaterial({
    color: 0x030202,
    roughness: 0.04,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 0.7,
  });
  const amberRingMat = new THREE.MeshStandardMaterial({
    color: 0xffd23f,
    emissive: 0xff9100,
    emissiveIntensity: 2.15,
    roughness: 0.18,
    toneMapped: false,
  });
  const glassLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.02,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    ior: 1.5,
    reflectivity: 1.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.1 : 0.11,
    depthWrite: false,
    envMapIntensity: 1.35,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x632d0f,
    roughness: 0.64,
    metalness: 0.02,
    envMapIntensity: 0.1,
  });
  const goldBuckleMat = new THREE.MeshStandardMaterial({
    color: 0xf7c952,
    roughness: 0.22,
    metalness: 0.9,
  });
  const cyanGemMat = new THREE.MeshStandardMaterial({
    color: 0x45e8ff,
    emissive: 0x14c8ff,
    emissiveIntensity: 1.4,
    roughness: 0.1,
  });
  const coreMaterial = new THREE.MeshStandardMaterial({
    color: 0xff9f24,
    emissive: 0xff7700,
    emissiveIntensity: 1.55,
    roughness: 0.2,
    toneMapped: false,
  });
  const wingStripMat = new THREE.MeshStandardMaterial({
    color: 0xfffbe0,
    emissive: 0xffbb3b,
    emissiveIntensity: 2.0,
    roughness: 0.15,
    toneMapped: false,
  });

  // ---- 1. CHUNKY MATTE JET-BLACK 3-TOED FEET (y=0 flush!) ----
  const buildFoot = () => {
    const fg = new THREE.Group();
    const toeGeo = new THREE.SphereGeometry(0.062, 14, 10);
    [-0.062, 0, 0.062].forEach((tx, idx) => {
      const toe = new THREE.Mesh(toeGeo, jetBlackMat);
      toe.scale.set(0.92, 0.72, 1.32 + (idx === 1 ? 0.12 : 0));
      toe.position.set(tx, 0.044, 0.045);
      toe.castShadow = true;
      fg.add(toe);
    });
    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.078, 0.11, 14), jetBlackMat);
    ankle.position.set(0, 0.088, 0);
    ankle.castShadow = true;
    fg.add(ankle);
    return fg;
  };
  const footLeft = buildFoot();
  footLeft.position.set(-0.125, 0, 0.02);
  footLeft.rotation.y = 0.15;
  bodyPivot.add(footLeft);

  const footRight = buildFoot();
  footRight.position.set(0.125, 0, 0.02);
  footRight.rotation.y = -0.15;
  bodyPivot.add(footRight);

  // ---- 2. COMPACT PLUMP ROUND BODY ----
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.3, 28, 22), orangeBodyMat);
  torso.scale.set(1.04, 0.9, 0.92);
  torso.position.set(0, 0.34, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Sculpted scalloped belly contour
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), bellyMat);
  belly.scale.set(0.98, 0.85, 0.52);
  belly.position.set(0, 0.31, 0.17);
  bodyPivot.add(belly);

  // ---- 3. REGULAR HEXAGON CHEST EMBLEM (sharp matte-black bezel + bright orange core) ----
  const emblemGroup = new THREE.Group();
  emblemGroup.position.set(0, 0.41, 0.285);
  emblemGroup.rotation.x = -0.16;
  const outerHex = new THREE.Mesh(
    new THREE.ExtrudeGeometry(createHexShape(0.086), {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 2,
    }),
    jetBlackMat
  );
  outerHex.position.z = -0.012;
  emblemGroup.add(outerHex);

  const innerHex = new THREE.Mesh(
    new THREE.ExtrudeGeometry(createHexShape(0.058), {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 2,
    }),
    coreMaterial
  );
  innerHex.position.z = 0.006;
  emblemGroup.add(innerHex);
  bodyPivot.add(emblemGroup);

  // ---- 4. DIAGONAL LEATHER EXPLORER SATCHEL (placed cleanly beside chest hex) ----
  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 0.51, 0.11),
    new THREE.Vector3(-0.11, 0.35, 0.275),
    new THREE.Vector3(0.14, 0.22, 0.235),
    new THREE.Vector3(0.26, 0.25, 0.02),
    new THREE.Vector3(0.11, 0.4, -0.26),
    new THREE.Vector3(-0.18, 0.51, -0.15),
    new THREE.Vector3(-0.22, 0.51, 0.11),
  ]);
  const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 32, 0.022, 8, true), leatherMat);
  strap.castShadow = true;
  bodyPivot.add(strap);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.052, 0.02), goldBuckleMat);
  buckle.position.set(-0.145, 0.39, 0.255);
  buckle.rotation.z = -0.58;
  bodyPivot.add(buckle);

  const pouchGroup = new THREE.Group();
  pouchGroup.position.set(0.25, 0.25, 0.1);
  pouchGroup.rotation.y = 0.7;
  const pouchBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.085), leatherMat);
  pouchBody.castShadow = true;
  pouchGroup.add(pouchBody);
  const gemClasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), cyanGemMat);
  gemClasp.position.set(0, 0.01, 0.052);
  pouchGroup.add(gemClasp);
  bodyPivot.add(pouchGroup);

  // ---- 5. COMPACT ROUNDED WINGS WITH GLOWING WHITE-AMBER CURVED STRIP ----
  const buildWing = (side: 1 | -1) => {
    const wg = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.08);
    shape.quadraticCurveTo(side * 0.18, 0.1, side * 0.21, -0.06);
    shape.quadraticCurveTo(side * 0.2, -0.23, side * 0.1, -0.3);
    shape.quadraticCurveTo(side * 0.02, -0.24, 0, -0.13);
    shape.closePath();

    const wingMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.065,
        bevelEnabled: true,
        bevelThickness: 0.038,
        bevelSize: 0.028,
        bevelSegments: 4,
      }),
      orangeBodyMat
    );
    wingMesh.position.z = -0.032;
    wingMesh.castShadow = true;
    wg.add(wingMesh);

    const stripCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.18, -0.02, 0.048),
      new THREE.Vector3(side * 0.205, -0.12, 0.052),
      new THREE.Vector3(side * 0.155, -0.24, 0.046),
      new THREE.Vector3(side * 0.095, -0.29, 0.036),
    ]);
    const strip = new THREE.Mesh(new THREE.TubeGeometry(stripCurve, 18, 0.013, 8, false), wingStripMat);
    wg.add(strip);
    return wg;
  };
  const wingLeft = buildWing(-1);
  wingLeft.position.set(-0.255, 0.43, 0.01);
  bodyPivot.add(wingLeft);

  const wingRight = buildWing(1);
  wingRight.position.set(0.255, 0.43, 0.01);
  bodyPivot.add(wingRight);

  // ---- 6. OVERSIZED CHIBI SCULPTED HEAD (~58% HEIGHT) ----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.87, 0.01);
  bodyPivot.add(headGroup);

  const headMesh = new THREE.Mesh(createSculptedHeadGeometry(), orangeBodyMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // ---- 7. TWO SLEEK ROUNDED JET-BLACK TRIANGULAR EAR TUFTS ----
  const earShape = new THREE.Shape();
  earShape.moveTo(-0.09, -0.02);
  earShape.quadraticCurveTo(-0.04, 0.16, 0, 0.22);
  earShape.quadraticCurveTo(0.04, 0.16, 0.09, -0.02);
  earShape.closePath();
  const earGeo = new THREE.ExtrudeGeometry(earShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  earGeo.center();

  const earLeft = new THREE.Mesh(earGeo, jetBlackMat);
  earLeft.position.set(-0.355, 0.345, -0.01);
  earLeft.rotation.set(0, 0.15, 0.28);
  earLeft.castShadow = true;
  headGroup.add(earLeft);

  const earRight = new THREE.Mesh(earGeo, jetBlackMat);
  earRight.position.set(0.355, 0.345, -0.01);
  earRight.rotation.set(0, -0.15, -0.28);
  earRight.castShadow = true;
  headGroup.add(earRight);

  // ---- 8. THREE CURVED ORANGE CREST FEATHERS ON TOP CENTER ----
  headGroup.add(
    createTaperedFeather(
      [
        new THREE.Vector3(-0.02, 0.36, 0.02),
        new THREE.Vector3(-0.01, 0.51, 0.01),
        new THREE.Vector3(0.08, 0.63, -0.02),
      ],
      0.042,
      orangeBodyMat
    )
  );
  headGroup.add(
    createTaperedFeather(
      [
        new THREE.Vector3(0.02, 0.36, 0.02),
        new THREE.Vector3(0.06, 0.47, 0.01),
        new THREE.Vector3(0.15, 0.53, -0.02),
      ],
      0.032,
      orangeBodyMat
    )
  );
  headGroup.add(
    createTaperedFeather(
      [
        new THREE.Vector3(-0.055, 0.36, 0.01),
        new THREE.Vector3(-0.055, 0.46, 0.0),
        new THREE.Vector3(0.0, 0.54, -0.02),
      ],
      0.028,
      orangeBodyMat
    )
  );

  // ---- 9. HUGE CLOSE-SET DOMED GLASS EYES WITH NEON AMBER-GOLD IRIS RINGS ----
  const buildSignatureEye = (side: 1 | -1) => {
    const eg = new THREE.Group();
    // Nestled right inside the sculpted eye sockets
    eg.position.set(side * 0.212, -0.01, 0.325);
    eg.rotation.y = side * 0.12;

    // Deep warm-dark inner eye backing
    const back = new THREE.Mesh(
      new THREE.CircleGeometry(0.186, 32),
      new THREE.MeshStandardMaterial({ color: 0x260c02, roughness: 0.35 })
    );
    back.position.z = 0.005;
    eg.add(back);

    // Subtle rich brown iris gradient rim around the neon amber ring
    const outerIris = new THREE.Mesh(
      new THREE.RingGeometry(0.135, 0.175, 36),
      new THREE.MeshStandardMaterial({ color: 0x591e04, roughness: 0.3 })
    );
    outerIris.position.z = 0.008;
    eg.add(outerIris);

    // Bright glowing neon amber-gold concentric iris ring!
    const irisRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.132, 0.022, 14, 36),
      amberRingMat
    );
    irisRing.position.z = 0.022;
    eg.add(irisRing);

    // Glossy jet-black pupil
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.114, 24, 18), glossyPupilMat);
    pupil.scale.set(1, 1, 0.42);
    pupil.position.z = 0.014;
    eg.add(pupil);

    // Crisp upper-left white catchlight dot
    const catchlight = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    catchlight.position.set(-0.046, 0.052, 0.068);
    eg.add(catchlight);

    // Blinking eyelid shutter
    const eyelid = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      orangeBodyMat
    );
    eyelid.rotation.x = Math.PI * 0.5;
    eyelid.scale.set(1, 1, 0.35);
    eyelid.position.set(0, 0, 0.035);
    eyelid.visible = false;
    eg.add(eyelid);

    // Clear glossy domed glass lens
    const lens = new THREE.Mesh(
      new THREE.SphereGeometry(0.195, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.5),
      glassLensMat
    );
    lens.rotation.x = Math.PI * 0.5;
    lens.scale.set(1, 1, 0.46);
    lens.position.z = 0.024;
    lens.renderOrder = 6;
    eg.add(lens);

    return { eg, eyelid };
  };

  const leftEye = buildSignatureEye(-1);
  headGroup.add(leftEye.eg);
  const rightEye = buildSignatureEye(1);
  headGroup.add(rightEye.eg);

  // ---- 10. SMALL SMOOTH SCULPTED MATTE-ORANGE BEAK ----
  const beakGeo = new THREE.SphereGeometry(0.052, 18, 14);
  const bPos = beakGeo.attributes.position;
  const bv = new THREE.Vector3();
  for (let i = 0; i < bPos.count; i++) {
    bv.fromBufferAttribute(bPos, i);
    // Taper downward into a cute rounded owl beak tip
    const downT = Math.max(0, -bv.y / 0.052);
    bv.x *= 0.88 * (1 - downT * 0.72);
    bv.y *= 1.45;
    bv.z *= 0.95 * (1 - downT * 0.45);
    if (bv.z > 0) bv.z *= 1.15;
    bPos.setXYZ(i, bv.x, bv.y, bv.z);
  }
  beakGeo.computeVertexNormals();
  const beak = new THREE.Mesh(
    beakGeo,
    new THREE.MeshStandardMaterial({
      color: 0xeb5608,
      emissive: 0x1c0500,
      emissiveIntensity: 0.05,
      roughness: 0.44,
      envMapIntensity: 0.1,
    })
  );
  beak.rotation.x = -0.22;
  beak.position.set(0, -0.088, 0.415);
  beak.castShadow = true;
  headGroup.add(beak);

  // ---- 11. DASH GOLDEN-ORANGE AURA SHIELD & CONTACT SHADOW ----
  const dashShield = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 20, 16),
    new THREE.MeshBasicMaterial({
      color: 0xffba42,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  dashShield.position.set(0, 0.65, 0);
  dashShield.visible = false;
  root.add(dashShield);

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 0.8),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    headGroup,
    wingLeft,
    wingRight,
    footLeft,
    footRight,
    eyelidLeft: leftEye.eyelid,
    eyelidRight: rightEye.eyelid,
    coreMaterial,
    dashShield,
    contactShadow,
  };
}

export interface CompanionRig {
  root: THREE.Group;
  wingLeft: THREE.Mesh;
  wingRight: THREE.Mesh;
  halo: THREE.Mesh;
  light: THREE.PointLight;
}

export function buildCompanionBot(): CompanionRig {
  const root = new THREE.Group();

  const slateMat = new THREE.MeshStandardMaterial({
    color: 0x263854,
    roughness: 0.26,
    metalness: 0.72,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffc84a,
    roughness: 0.22,
    metalness: 0.88,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x0b1220,
    roughness: 0.1,
    metalness: 0.25,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x8cf4ff,
    emissive: 0x3edcff,
    emissiveIntensity: 2.0,
    toneMapped: false,
  });
  const wingMat = new THREE.MeshBasicMaterial({
    color: 0x8af0ff,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), slateMat);
  body.scale.set(1.08, 0.94, 0.96);
  body.castShadow = true;
  root.add(body);

  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.022, 10, 28), goldMat);
  trim.rotation.x = Math.PI * 0.5;
  root.add(trim);

  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 14), visorMat);
  visor.scale.set(1.12, 0.68, 0.55);
  visor.position.set(0, 0.01, 0.15);
  root.add(visor);

  const eyeGeo = new THREE.SphereGeometry(0.042, 10, 8);
  [-0.074, 0.074].forEach((ex) => {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.scale.set(1, 1.25, 0.7);
    eye.position.set(ex, 0.01, 0.242);
    root.add(eye);
  });

  [-1, 1].forEach((side) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.15, 8), goldMat);
    stem.position.set(side * 0.09, 0.27, 0);
    stem.rotation.z = side * -0.35;
    root.add(stem);
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xffe885, emissive: 0xffb324, emissiveIntensity: 2.0, toneMapped: false })
    );
    tip.position.set(side * 0.125, 0.34, 0);
    root.add(tip);
  });

  const wingGeo = new THREE.CircleGeometry(0.16, 14);
  const wingLeft = new THREE.Mesh(wingGeo, wingMat);
  wingLeft.scale.set(1.35, 0.65, 1);
  wingLeft.position.set(-0.34, 0.04, -0.02);
  root.add(wingLeft);

  const wingRight = new THREE.Mesh(wingGeo, wingMat);
  wingRight.scale.set(1.35, 0.65, 1);
  wingRight.position.set(0.34, 0.04, -0.02);
  root.add(wingRight);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.36, 24),
    new THREE.MeshBasicMaterial({ color: 0xffdf70, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
  );
  root.add(halo);

  const light = new THREE.PointLight(0x7beaff, 1.2, 4.5);
  root.add(light);

  return { root, wingLeft, wingRight, halo, light };
}
