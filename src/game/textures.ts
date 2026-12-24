import * as THREE from 'three';

export interface ProceduralTextures {
  grass: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  rock: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  flagstone: THREE.CanvasTexture;
  flagstoneBump: THREE.CanvasTexture;
  sandGrass: THREE.CanvasTexture;
  sandRock: THREE.CanvasTexture;
  twilightTop: THREE.CanvasTexture;
  twilightCrystal: THREE.CanvasTexture;
  marbleGold: THREE.CanvasTexture;
  waterfall: THREE.CanvasTexture;
  windStream: THREE.CanvasTexture;
  splashRing: THREE.CanvasTexture;
  mushroomCap: THREE.CanvasTexture;
  obeliskRune: THREE.CanvasTexture;
  obeliskBand: THREE.CanvasTexture;
  golemStone: THREE.CanvasTexture;
  golemRunesEmissive: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  sparkle: THREE.CanvasTexture;
  feather: THREE.CanvasTexture;
  softMist: THREE.CanvasTexture;
  bellyScallops: THREE.CanvasTexture;
  popDmg1: THREE.CanvasTexture;
  popCrit2: THREE.CanvasTexture;
  popPurified: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finishTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  options: {
    repeatX?: number;
    repeatY?: number;
    clamp?: boolean;
    isDataMap?: boolean;
  } = {}
): THREE.CanvasTexture {
  const { repeatX = 1, repeatY = 1, clamp = false, isDataMap = false } = options;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, anisotropy || 1);
  // Color maps use sRGB; bump/roughness data maps stay linear (NoColorSpace)
  tex.colorSpace = isDataMap ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeBadgeTexture(label: string, fillTop: string, fillBot: string, stroke: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 96);
  ctx.clearRect(0, 0, 256, 96);
  ctx.font = '900 46px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(20, 12, 32, 0.88)';
  ctx.strokeText(label, 128, 48);

  ctx.lineWidth = 5;
  ctx.strokeStyle = stroke;
  ctx.strokeText(label, 128, 48);

  const grad = ctx.createLinearGradient(0, 22, 0, 74);
  grad.addColorStop(0, fillTop);
  grad.addColorStop(1, fillBot);
  ctx.fillStyle = grad;
  ctx.fillText(label, 128, 48);
  return c;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Stylized Emerald Grass + Painterly Tufts & Bump Map
  const [gc, gctx] = makeCanvas(512, 512);
  const [gbc, gbctx] = makeCanvas(512, 512);
  const gGrad = gctx.createLinearGradient(0, 0, 512, 512);
  gGrad.addColorStop(0, '#6ed945');
  gGrad.addColorStop(0.5, '#4fc034');
  gGrad.addColorStop(1, '#379c26');
  gctx.fillStyle = gGrad;
  gctx.fillRect(0, 0, 512, 512);

  gbctx.fillStyle = '#808080';
  gbctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 950; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 4 + Math.random() * 14;
    const angle = Math.random() * Math.PI;
    gctx.fillStyle =
      i % 4 === 0
        ? 'rgba(176, 248, 92, 0.36)'
        : i % 4 === 1
        ? 'rgba(110, 222, 64, 0.32)'
        : 'rgba(32, 118, 26, 0.24)';
    gctx.beginPath();
    gctx.ellipse(x, y, r, r * 0.62, angle, 0, Math.PI * 2);
    gctx.fill();

    gbctx.fillStyle = i % 2 === 0 ? 'rgba(215,215,215,0.28)' : 'rgba(65,65,65,0.25)';
    gbctx.beginPath();
    gbctx.ellipse(x, y, r * 0.9, r * 0.55, angle, 0, Math.PI * 2);
    gbctx.fill();
  }
  gctx.strokeStyle = 'rgba(202, 255, 126, 0.48)';
  gctx.lineWidth = 2.6;
  gbctx.strokeStyle = 'rgba(240, 240, 240, 0.42)';
  gbctx.lineWidth = 2.4;
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const dx = (Math.random() - 0.5) * 8;
    const dy = -9 - Math.random() * 9;
    gctx.beginPath();
    gctx.moveTo(x, y);
    gctx.lineTo(x + dx, y + dy);
    gctx.stroke();

    gbctx.beginPath();
    gbctx.moveTo(x, y);
    gbctx.lineTo(x + dx, y + dy);
    gbctx.stroke();
  }
  const grass = finishTexture(gc, maxAnisotropy, { repeatX: 2, repeatY: 1 });
  const grassBump = finishTexture(gbc, maxAnisotropy, { repeatX: 2, repeatY: 1, isDataMap: true });

  // 2. Layered Cliff-Rock Strata + Bump Map
  const [rc, rctx] = makeCanvas(512, 512);
  const [rbc, rbctx] = makeCanvas(512, 512);
  const rBase = rctx.createLinearGradient(0, 0, 0, 512);
  rBase.addColorStop(0, '#ae8256');
  rBase.addColorStop(0.5, '#8a623f');
  rBase.addColorStop(1, '#5e4128');
  rctx.fillStyle = rBase;
  rctx.fillRect(0, 0, 512, 512);

  rbctx.fillStyle = '#808080';
  rbctx.fillRect(0, 0, 512, 512);

  // Horizontal cliff rock strata bands
  for (let s = 0; s < 10; s++) {
    const sy = s * 52;
    rctx.fillStyle = s % 2 === 0 ? 'rgba(218, 174, 120, 0.18)' : 'rgba(64, 42, 24, 0.22)';
    rctx.fillRect(0, sy, 512, 24);
    rbctx.fillStyle = s % 2 === 0 ? 'rgba(210, 210, 210, 0.25)' : 'rgba(55, 55, 55, 0.25)';
    rbctx.fillRect(0, sy, 512, 24);
  }
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 22 + Math.random() * 68;
    const h = 14 + Math.random() * 42;
    rctx.fillStyle =
      i % 3 === 0
        ? 'rgba(212, 168, 114, 0.34)'
        : i % 3 === 1
        ? 'rgba(116, 80, 48, 0.36)'
        : 'rgba(60, 40, 24, 0.32)';
    rctx.beginPath();
    rctx.roundRect(x, y, w, h, 9);
    rctx.fill();

    rbctx.fillStyle = i % 2 === 0 ? 'rgba(220,220,220,0.34)' : 'rgba(48,48,48,0.35)';
    rbctx.beginPath();
    rbctx.roundRect(x, y, w, h, 9);
    rbctx.fill();
  }
  // Subtle mossy streaks along top rim
  for (let i = 0; i < 52; i++) {
    rctx.fillStyle = 'rgba(84, 182, 54, 0.3)';
    rctx.beginPath();
    rctx.ellipse(Math.random() * 512, Math.random() * 110, 14 + Math.random() * 20, 6, 0, 0, Math.PI * 2);
    rctx.fill();
  }
  const rock = finishTexture(rc, maxAnisotropy, { repeatX: 1.5, repeatY: 1.5 });
  const rockBump = finishTexture(rbc, maxAnisotropy, { repeatX: 1.5, repeatY: 1.5, isDataMap: true });

  // 3. Mossy Ancient Carved Stone + Cracked Bump Map
  const [sc, sctx] = makeCanvas(512, 512);
  const [sbc, sbctx] = makeCanvas(512, 512);
  sctx.fillStyle = '#cfc7b2';
  sctx.fillRect(0, 0, 512, 512);
  sbctx.fillStyle = '#505050';
  sbctx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 4; row++) {
    const ry = row * 128;
    const offset = row % 2 === 0 ? 0 : 64;
    for (let col = -1; col < 5; col++) {
      const rx = col * 128 + offset;
      const shade = 204 + Math.floor(Math.random() * 32);
      const blockGrad = sctx.createLinearGradient(rx, ry, rx, ry + 120);
      blockGrad.addColorStop(0, `rgb(${Math.min(255, shade + 12)}, ${Math.min(255, shade + 4)}, ${shade - 14})`);
      blockGrad.addColorStop(1, `rgb(${shade - 18}, ${shade - 24}, ${shade - 38})`);
      sctx.fillStyle = blockGrad;
      sctx.strokeStyle = 'rgba(72, 92, 52, 0.58)';
      sctx.lineWidth = 6;
      sctx.beginPath();
      sctx.roundRect(rx + 5, ry + 5, 118, 118, 12);
      sctx.fill();
      sctx.stroke();

      // Bump block relief + recessed mortar joints
      sbctx.fillStyle = `rgb(${155 + (col % 3) * 18}, ${155 + (col % 3) * 18}, ${155 + (col % 3) * 18})`;
      sbctx.strokeStyle = '#202020';
      sbctx.lineWidth = 7;
      sbctx.beginPath();
      sbctx.roundRect(rx + 5, ry + 5, 118, 118, 12);
      sbctx.fill();
      sbctx.stroke();

      // Subtle stone cracks
      if ((row + col) % 2 === 0) {
        sctx.strokeStyle = 'rgba(84, 74, 58, 0.35)';
        sctx.lineWidth = 2;
        sbctx.strokeStyle = '#383838';
        sbctx.lineWidth = 3;
        const cx = rx + 35 + Math.random() * 45;
        const cy = ry + 30 + Math.random() * 40;
        [sctx, sbctx].forEach((ctx) => {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + 18, cy + 16);
          ctx.lineTo(cx + 8, cy + 38);
          ctx.stroke();
        });
      }
    }
  }
  // Lush green moss creeping into crevices
  for (let i = 0; i < 85; i++) {
    const mx = Math.random() * 512;
    const my = Math.random() * 512;
    const mr = 7 + Math.random() * 20;
    sctx.fillStyle = i % 2 === 0 ? 'rgba(88, 178, 52, 0.36)' : 'rgba(60, 140, 38, 0.28)';
    sctx.beginPath();
    sctx.arc(mx, my, mr, 0, Math.PI * 2);
    sctx.fill();
  }
  const stone = finishTexture(sc, maxAnisotropy, { repeatX: 1.5, repeatY: 1.5 });
  const stoneBump = finishTexture(sbc, maxAnisotropy, { repeatX: 1.5, repeatY: 1.5, isDataMap: true });

  // 4. Stepped Flagstone Paving + Bump Map
  const [fc, fctx] = makeCanvas(512, 512);
  const [fbc, fbctx] = makeCanvas(512, 512);
  fctx.fillStyle = '#539138';
  fctx.fillRect(0, 0, 512, 512);
  fbctx.fillStyle = '#3a3a3a';
  fbctx.fillRect(0, 0, 512, 512);
  const slabs = [
    [16, 16, 224, 224],
    [256, 16, 240, 180],
    [256, 212, 240, 284],
    [16, 256, 224, 240],
  ];
  slabs.forEach(([x, y, w, h], idx) => {
    const grad = fctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, idx % 2 === 0 ? '#eae2d2' : '#ded6c3');
    grad.addColorStop(1, '#b8b09c');
    fctx.fillStyle = grad;
    fctx.strokeStyle = '#625b4b';
    fctx.lineWidth = 6;
    fctx.beginPath();
    fctx.roundRect(x, y, w, h, 24);
    fctx.fill();
    fctx.stroke();

    fbctx.fillStyle = idx % 2 === 0 ? '#d8d8d8' : '#c6c6c6';
    fbctx.strokeStyle = '#252525';
    fbctx.lineWidth = 8;
    fbctx.beginPath();
    fbctx.roundRect(x, y, w, h, 24);
    fbctx.fill();
    fbctx.stroke();
  });
  const flagstone = finishTexture(fc, maxAnisotropy, { repeatX: 2, repeatY: 1 });
  const flagstoneBump = finishTexture(fbc, maxAnisotropy, { repeatX: 2, repeatY: 1, isDataMap: true });

  // 4b. World 2: Golden Wind Spires (Sunlit Amber Turf & Warm Sandstone Canyon Strata)
  const [sgc, sgctx] = makeCanvas(256, 256);
  const sgGrad = sgctx.createLinearGradient(0, 0, 256, 256);
  sgGrad.addColorStop(0, '#f7c143');
  sgGrad.addColorStop(0.55, '#e09524');
  sgGrad.addColorStop(1, '#c46c12');
  sgctx.fillStyle = sgGrad;
  sgctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    sgctx.fillStyle = i % 2 === 0 ? 'rgba(255, 232, 135, 0.32)' : 'rgba(156, 76, 12, 0.22)';
    sgctx.beginPath();
    sgctx.ellipse(Math.random() * 256, Math.random() * 256, 5 + Math.random() * 11, 4, Math.random() * 3, 0, Math.PI * 2);
    sgctx.fill();
  }
  const sandGrass = finishTexture(sgc, maxAnisotropy, { repeatX: 2, repeatY: 1 });

  const [src2, sr2ctx] = makeCanvas(256, 256);
  const sr2Grad = sr2ctx.createLinearGradient(0, 0, 0, 256);
  sr2Grad.addColorStop(0, '#e39b56');
  sr2Grad.addColorStop(0.5, '#c47233');
  sr2Grad.addColorStop(1, '#8a461c');
  sr2ctx.fillStyle = sr2Grad;
  sr2ctx.fillRect(0, 0, 256, 256);
  for (let s = 0; s < 8; s++) {
    sr2ctx.fillStyle = s % 2 === 0 ? 'rgba(255, 210, 145, 0.22)' : 'rgba(96, 40, 12, 0.26)';
    sr2ctx.fillRect(0, s * 32, 256, 14);
  }
  const sandRock = finishTexture(src2, maxAnisotropy, { repeatX: 1.5, repeatY: 1.5 });

  // 4c. World 3: Twilight Crystal Isles (Luminous Indigo Moss & Amethyst Crystal Rock)
  const [twc, twctx] = makeCanvas(256, 256);
  const twGrad = twctx.createLinearGradient(0, 0, 256, 256);
  twGrad.addColorStop(0, '#4be3d6');
  twGrad.addColorStop(0.5, '#2b8fb5');
  twGrad.addColorStop(1, '#264487');
  twctx.fillStyle = twGrad;
  twctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 180; i++) {
    twctx.fillStyle = i % 3 === 0 ? 'rgba(155, 255, 245, 0.35)' : 'rgba(128, 72, 224, 0.28)';
    twctx.beginPath();
    twctx.arc(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 10, 0, Math.PI * 2);
    twctx.fill();
  }
  const twilightTop = finishTexture(twc, maxAnisotropy, { repeatX: 2, repeatY: 1 });

  const [tcc, tcctx] = makeCanvas(256, 256);
  const tcGrad = tcctx.createLinearGradient(0, 0, 0, 256);
  tcGrad.addColorStop(0, '#503d7d');
  tcGrad.addColorStop(0.55, '#332459');
  tcGrad.addColorStop(1, '#1d1438');
  tcctx.fillStyle = tcGrad;
  tcctx.fillRect(0, 0, 256, 256);
  tcctx.strokeStyle = 'rgba(175, 110, 255, 0.42)';
  tcctx.lineWidth = 3;
  for (let i = 0; i < 32; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    tcctx.beginPath();
    tcctx.moveTo(x, y);
    tcctx.lineTo(x + 22, y + 18);
    tcctx.lineTo(x + 8, y + 40);
    tcctx.stroke();
  }
  const twilightCrystal = finishTexture(tcc, maxAnisotropy, { repeatX: 1.5, repeatY: 1.5 });

  // 4d. World 4: Crown of the Sacred Tree Citadel (Ivory Marble & Gold Filigree)
  const [mgc, mgctx] = makeCanvas(256, 256);
  const mgGrad = mgctx.createLinearGradient(0, 0, 256, 256);
  mgGrad.addColorStop(0, '#fbf8ee');
  mgGrad.addColorStop(0.5, '#ede4ce');
  mgGrad.addColorStop(1, '#d6c8a8');
  mgctx.fillStyle = mgGrad;
  mgctx.fillRect(0, 0, 256, 256);
  mgctx.strokeStyle = 'rgba(218, 168, 52, 0.72)';
  mgctx.lineWidth = 6;
  mgctx.strokeRect(10, 10, 236, 236);
  mgctx.strokeRect(24, 24, 208, 208);
  mgctx.strokeStyle = 'rgba(84, 194, 118, 0.35)';
  mgctx.lineWidth = 3;
  mgctx.beginPath();
  mgctx.moveTo(10, 128);
  mgctx.lineTo(246, 128);
  mgctx.moveTo(128, 10);
  mgctx.lineTo(128, 246);
  mgctx.stroke();
  const marbleGold = finishTexture(mgc, maxAnisotropy, { repeatX: 2, repeatY: 1 });

  // 5. Luminous Turquoise-White Animated Waterfall + Wind Gust Ribbon + Splash Ring
  const [wc, wctx] = makeCanvas(256, 512);
  const wGrad = wctx.createLinearGradient(0, 0, 256, 0);
  wGrad.addColorStop(0, 'rgba(54, 198, 255, 0.72)');
  wGrad.addColorStop(0.24, 'rgba(132, 234, 255, 0.9)');
  wGrad.addColorStop(0.5, 'rgba(238, 253, 255, 0.96)');
  wGrad.addColorStop(0.76, 'rgba(132, 234, 255, 0.9)');
  wGrad.addColorStop(1, 'rgba(54, 198, 255, 0.72)');
  wctx.fillStyle = wGrad;
  wctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 88; i++) {
    const x = Math.random() * 240;
    const y = Math.random() * 512;
    const w = 4 + Math.random() * 14;
    const h = 44 + Math.random() * 110;
    wctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.9)' : 'rgba(52, 188, 246, 0.52)';
    wctx.fillRect(x, y, w, h);
    if (y + h > 512) wctx.fillRect(x, y - 512, w, h);
  }
  const waterfall = finishTexture(wc, maxAnisotropy);

  const [wsc, wsctx] = makeCanvas(256, 128);
  wsctx.clearRect(0, 0, 256, 128);
  for (let i = 0; i < 16; i++) {
    const y = 8 + i * 7.5;
    wsctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 248, 200, 0.85)' : 'rgba(180, 246, 255, 0.72)';
    wsctx.lineWidth = 2.5 + (i % 3);
    wsctx.beginPath();
    wsctx.moveTo(0, y);
    wsctx.bezierCurveTo(64, y - 7, 128, y + 7, 256, y);
    wsctx.stroke();
  }
  const windStream = finishTexture(wsc, maxAnisotropy);

  const [src, srctx] = makeCanvas(128, 128);
  const srGrad = srctx.createRadialGradient(64, 64, 18, 64, 64, 60);
  srGrad.addColorStop(0, 'rgba(200, 248, 255, 0)');
  srGrad.addColorStop(0.58, 'rgba(180, 246, 255, 0.35)');
  srGrad.addColorStop(0.78, 'rgba(255, 255, 255, 0.95)');
  srGrad.addColorStop(1, 'rgba(180, 246, 255, 0)');
  srctx.fillStyle = srGrad;
  srctx.fillRect(0, 0, 128, 128);
  const splashRing = finishTexture(src, 1, { clamp: true });

  // 6. Vibrant Red-and-Cream Spotted Mushroom Cap
  const [mc, mctx] = makeCanvas(256, 256);
  const mGrad = mctx.createLinearGradient(0, 0, 0, 256);
  mGrad.addColorStop(0, '#ff5938');
  mGrad.addColorStop(0.65, '#e3341d');
  mGrad.addColorStop(1, '#b31f10');
  mctx.fillStyle = mGrad;
  mctx.fillRect(0, 0, 256, 256);
  mctx.fillStyle = '#fff9eb';
  [
    [40, 56, 23], [130, 44, 20], [214, 72, 21],
    [82, 128, 27], [176, 134, 24], [28, 178, 18],
    [130, 198, 21], [220, 192, 18], [86, 234, 15],
  ].forEach(([x, y, r]) => {
    mctx.beginPath();
    mctx.arc(x, y, r, 0, Math.PI * 2);
    mctx.fill();
  });
  const mushroomCap = finishTexture(mc, maxAnisotropy);

  // 7. Glowing Golden Spiral Obelisk Rune + Chiseled Stone Band Texture
  const [oc, octx] = makeCanvas(256, 256);
  octx.clearRect(0, 0, 256, 256);
  octx.strokeStyle = '#ffe566';
  octx.lineWidth = 12;
  octx.lineCap = 'round';
  octx.shadowColor = '#ff9e14';
  octx.shadowBlur = 22;
  octx.beginPath();
  for (let t = 0; t < Math.PI * 5.2; t += 0.1) {
    const r = t * 5.6;
    const x = 128 + Math.cos(t) * r;
    const y = 128 + Math.sin(t) * r;
    if (t === 0) octx.moveTo(x, y);
    else octx.lineTo(x, y);
  }
  octx.stroke();
  const obeliskRune = finishTexture(oc, maxAnisotropy, { clamp: true });

  const [obc, obctx] = makeCanvas(256, 512);
  obctx.fillStyle = '#8b8374';
  obctx.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 64) {
    obctx.fillStyle = y % 128 === 0 ? 'rgba(62, 56, 48, 0.5)' : 'rgba(196, 184, 160, 0.25)';
    obctx.fillRect(0, y, 256, 8);
    obctx.strokeStyle = 'rgba(255, 210, 92, 0.68)';
    obctx.lineWidth = 4;
    obctx.strokeRect(24, y + 18, 208, 32);
  }
  const obeliskBand = finishTexture(obc, maxAnisotropy);

  // 8. Golem & Colossus Dark Mossy Stone + Corrupted Rune Cracks Emissive
  const [gsc, gsctx] = makeCanvas(256, 256);
  gsctx.fillStyle = '#474f5c';
  gsctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 95; i++) {
    gsctx.fillStyle = i % 3 === 0 ? 'rgba(95, 108, 122, 0.45)' : 'rgba(34, 38, 46, 0.48)';
    gsctx.beginPath();
    gsctx.roundRect(Math.random() * 256, Math.random() * 256, 16 + Math.random() * 34, 14 + Math.random() * 28, 6);
    gsctx.fill();
  }
  for (let i = 0; i < 28; i++) {
    gsctx.fillStyle = 'rgba(72, 164, 52, 0.34)';
    gsctx.beginPath();
    gsctx.arc(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 14, 0, Math.PI * 2);
    gsctx.fill();
  }
  const golemStone = finishTexture(gsc, maxAnisotropy);

  const [grc, grctx] = makeCanvas(256, 256);
  grctx.fillStyle = '#000000';
  grctx.fillRect(0, 0, 256, 256);
  grctx.strokeStyle = '#ffffff';
  grctx.lineWidth = 7;
  grctx.lineCap = 'round';
  [
    [[36, 36], [96, 86], [78, 146], [134, 198]],
    [[210, 32], [162, 92], [190, 152], [148, 224]],
    [[44, 186], [108, 148], [164, 128], [220, 188]],
  ].forEach((pts) => {
    grctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? grctx.moveTo(x, y) : grctx.lineTo(x, y)));
    grctx.stroke();
  });
  const golemRunesEmissive = finishTexture(grc, maxAnisotropy);

  // 9. Soft Radial Contact Shadow
  const [cc, cctx] = makeCanvas(128, 128);
  const cGrad = cctx.createRadialGradient(64, 64, 8, 64, 64, 58);
  cGrad.addColorStop(0, 'rgba(18, 28, 16, 0.56)');
  cGrad.addColorStop(0.55, 'rgba(18, 28, 16, 0.22)');
  cGrad.addColorStop(1, 'rgba(18, 28, 16, 0)');
  cctx.fillStyle = cGrad;
  cctx.fillRect(0, 0, 128, 128);
  const contactShadow = finishTexture(cc, 1, { clamp: true });

  // 10. Crisp Golden Star Sparkle & Glowing Feather Sprite
  const [spc, spctx] = makeCanvas(64, 64);
  const spGrad = spctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  spGrad.addColorStop(0, 'rgba(255,255,255,1)');
  spGrad.addColorStop(0.35, 'rgba(255,244,180,0.92)');
  spGrad.addColorStop(1, 'rgba(255,196,64,0)');
  spctx.fillStyle = spGrad;
  spctx.fillRect(0, 0, 64, 64);
  const sparkle = finishTexture(spc, 1, { clamp: true });

  const [ftc, ftctx] = makeCanvas(64, 64);
  ftctx.save();
  ftctx.translate(32, 32);
  ftctx.rotate(-0.45);
  const ftGrad = ftctx.createLinearGradient(-22, 0, 22, 0);
  ftGrad.addColorStop(0, '#ff8e24');
  ftGrad.addColorStop(0.6, '#ffd859');
  ftGrad.addColorStop(1, '#fffbe0');
  ftctx.fillStyle = ftGrad;
  ftctx.beginPath();
  ftctx.ellipse(0, 0, 24, 9, 0, 0, Math.PI * 2);
  ftctx.fill();
  ftctx.restore();
  const feather = finishTexture(ftc, 1, { clamp: true });

  // 11. Soft Cloud / Waterfall Mist Puff
  const [sfc, sfctx] = makeCanvas(128, 128);
  const sfGrad = sfctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  sfGrad.addColorStop(0, 'rgba(255,255,255,0.9)');
  sfGrad.addColorStop(0.5, 'rgba(235,248,255,0.45)');
  sfGrad.addColorStop(1, 'rgba(235,248,255,0)');
  sfctx.fillStyle = sfGrad;
  sfctx.fillRect(0, 0, 128, 128);
  const softMist = finishTexture(sfc, 1, { clamp: true });

  // 12. Owl Sculpted Belly Feather Scallops
  const [bc, bctx] = makeCanvas(256, 256);
  const bGrad = bctx.createLinearGradient(0, 0, 0, 256);
  bGrad.addColorStop(0, '#eb560a');
  bGrad.addColorStop(1, '#cf3d04');
  bctx.fillStyle = bGrad;
  bctx.fillRect(0, 0, 256, 256);
  bctx.strokeStyle = 'rgba(130, 32, 2, 0.45)';
  bctx.lineWidth = 4;
  for (let row = 0; row < 6; row++) {
    const ry = 42 + row * 34;
    const off = row % 2 === 0 ? 0 : 28;
    for (let col = -1; col < 6; col++) {
      const rx = col * 56 + off;
      bctx.beginPath();
      bctx.arc(rx, ry, 28, 0.14 * Math.PI, 0.86 * Math.PI);
      bctx.stroke();
    }
  }
  const bellyScallops = finishTexture(bc, maxAnisotropy);

  // 13. Floating Combat Juice Popups
  const popDmg1 = finishTexture(makeBadgeTexture('-1', '#fff8e0', '#ffb84d', '#d9570b'), 1, { clamp: true });
  const popCrit2 = finishTexture(makeBadgeTexture('CRIT -2!', '#ffffff', '#ffdf38', '#ff5b1f'), 1, { clamp: true });
  const popPurified = finishTexture(makeBadgeTexture('PURIFIED!', '#ffffff', '#8cffb8', '#22b86a'), 1, { clamp: true });

  return {
    grass,
    grassBump,
    rock,
    rockBump,
    stone,
    stoneBump,
    flagstone,
    flagstoneBump,
    sandGrass,
    sandRock,
    twilightTop,
    twilightCrystal,
    marbleGold,
    waterfall,
    windStream,
    splashRing,
    mushroomCap,
    obeliskRune,
    obeliskBand,
    golemStone,
    golemRunesEmissive,
    contactShadow,
    sparkle,
    feather,
    softMist,
    bellyScallops,
    popDmg1,
    popCrit2,
    popPurified,
    dispose: () => {
      grass.dispose();
      grassBump.dispose();
      rock.dispose();
      rockBump.dispose();
      stone.dispose();
      stoneBump.dispose();
      flagstone.dispose();
      flagstoneBump.dispose();
      sandGrass.dispose();
      sandRock.dispose();
      twilightTop.dispose();
      twilightCrystal.dispose();
      marbleGold.dispose();
      waterfall.dispose();
      windStream.dispose();
      splashRing.dispose();
      mushroomCap.dispose();
      obeliskRune.dispose();
      obeliskBand.dispose();
      golemStone.dispose();
      golemRunesEmissive.dispose();
      contactShadow.dispose();
      sparkle.dispose();
      feather.dispose();
      softMist.dispose();
      bellyScallops.dispose();
      popDmg1.dispose();
      popCrit2.dispose();
      popPurified.dispose();
    },
  };
}
