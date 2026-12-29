import * as THREE from 'three';

function applyTex(
  tex: THREE.CanvasTexture,
  anisotropy: number,
  isColor: boolean,
  rx = 1,
  ry = 1,
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = Math.min(8, anisotropy || 4);
  tex.needsUpdate = true;
  return tex;
}

export interface PBRMapSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

// Weathered Algiers asphalt with gravel aggregate, tire wear tracks, subtle cracks, and oil patches
export function createAsphaltPBR(anisotropy: number): PBRMapSet {
  const size = 512;
  const col = document.createElement('canvas');
  const bmp = document.createElement('canvas');
  const rgh = document.createElement('canvas');
  col.width = bmp.width = rgh.width = size;
  col.height = bmp.height = rgh.height = size;
  const cCtx = col.getContext('2d')!;
  const bCtx = bmp.getContext('2d')!;
  const rCtx = rgh.getContext('2d')!;

  cCtx.fillStyle = '#303338';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // Darker glossy tire-wear tracks (slightly lower roughness!)
  const drawTrack = (x: number, w: number) => {
    const g = cCtx.createLinearGradient(x - w, 0, x + w, 0);
    g.addColorStop(0, 'rgba(20,22,25,0)');
    g.addColorStop(0.5, 'rgba(18,20,24,0.38)');
    g.addColorStop(1, 'rgba(20,22,25,0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(x - w, 0, w * 2, size);

    const rg = rCtx.createLinearGradient(x - w, 0, x + w, 0);
    rg.addColorStop(0, 'rgba(130,130,130,0)');
    rg.addColorStop(0.5, 'rgba(95,95,95,0.65)');
    rg.addColorStop(1, 'rgba(130,130,130,0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(x - w, 0, w * 2, size);
  };
  drawTrack(140, 48);
  drawTrack(372, 48);

  // Aggregate stone speckle
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 1 + Math.random() * 2.2;
    const v = 32 + Math.floor(Math.random() * 44);
    cCtx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    cCtx.fillRect(x, y, s, s);
    const bv = 90 + Math.floor(Math.random() * 100);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, s, s);
  }

  // Subtle asphalt cracks
  cCtx.strokeStyle = 'rgba(12,13,15,0.72)';
  bCtx.strokeStyle = 'rgb(24,24,24)';
  for (let k = 0; k < 5; k++) {
    cCtx.lineWidth = 1.5;
    bCtx.lineWidth = 2.5;
    let cx = Math.random() * size;
    let cy = Math.random() * size;
    cCtx.beginPath();
    bCtx.beginPath();
    cCtx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let j = 0; j < 7; j++) {
      cx += (Math.random() - 0.5) * 44;
      cy += Math.random() * 40;
      cCtx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    cCtx.stroke();
    bCtx.stroke();
  }

  // Subtle damp/oil sheen patches
  for (let i = 0; i < 6; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const pr = 16 + Math.random() * 34;
    const og = rCtx.createRadialGradient(px, py, 2, px, py, pr);
    og.addColorStop(0, 'rgba(62,62,62,0.55)');
    og.addColorStop(1, 'rgba(180,180,180,0)');
    rCtx.fillStyle = og;
    rCtx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }

  // Faded painted center dashes
  cCtx.fillStyle = 'rgba(238,233,222,0.78)';
  cCtx.fillRect(250, 26, 12, 118);
  cCtx.fillRect(250, 282, 12, 118);
  rCtx.fillStyle = 'rgb(165,165,165)';
  rCtx.fillRect(250, 26, 12, 118);
  rCtx.fillRect(250, 282, 12, 118);

  return {
    map: applyTex(new THREE.CanvasTexture(col), anisotropy, true, 1, 9),
    bumpMap: applyTex(new THREE.CanvasTexture(bmp), anisotropy, false, 1, 9),
    roughnessMap: applyTex(new THREE.CanvasTexture(rgh), anisotropy, false, 1, 9),
  };
}

// Whitewashed French-colonial Haussmann facade (Bab El Oued / Grande Poste / Place 1er Mai)
export function createColonialFacadePBR(anisotropy: number): PBRMapSet {
  const w = 512;
  const h = 512;
  const col = document.createElement('canvas');
  const bmp = document.createElement('canvas');
  const rgh = document.createElement('canvas');
  col.width = bmp.width = rgh.width = w;
  col.height = bmp.height = rgh.height = h;
  const cCtx = col.getContext('2d')!;
  const bCtx = bmp.getContext('2d')!;
  const rCtx = rgh.getContext('2d')!;

  cCtx.fillStyle = '#ece5d8';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, w, h);

  // Subtle weathered plaster grain & Mediterranean dampness along base
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const alpha = Math.random() * 0.08;
    cCtx.fillStyle = Math.random() > 0.45 ? `rgba(128,116,96,${alpha})` : `rgba(255,252,246,${alpha})`;
    cCtx.fillRect(x, y, 4, 4);
    bCtx.fillStyle = `rgba(${100 + Math.random() * 70},${100 + Math.random() * 70},${100 + Math.random() * 70},0.35)`;
    bCtx.fillRect(x, y, 3, 3);
  }
  const damp = cCtx.createLinearGradient(0, h - 110, 0, h);
  damp.addColorStop(0, 'rgba(92,88,78,0)');
  damp.addColorStop(1, 'rgba(72,68,58,0.42)');
  cCtx.fillStyle = damp;
  cCtx.fillRect(0, h - 110, w, 110);

  const dampR = rCtx.createLinearGradient(0, h - 110, 0, h);
  dampR.addColorStop(0, 'rgba(200,200,200,0)');
  dampR.addColorStop(1, 'rgba(110,110,110,0.65)');
  rCtx.fillStyle = dampR;
  rCtx.fillRect(0, h - 110, w, 110);

  // Horizontal cornices
  for (const fy of [104, 224, 344]) {
    cCtx.fillStyle = '#d3c8b4';
    cCtx.fillRect(0, fy, w, 12);
    bCtx.fillStyle = '#e5e5e5';
    bCtx.fillRect(0, fy, w, 12);
    cCtx.fillStyle = 'rgba(0,0,0,0.16)';
    cCtx.fillRect(0, fy + 12, w, 5);
  }

  // Upper Colonial Windows with louvered Algiers blue shutters & wrought iron railings!
  for (const rowY of [28, 138, 258]) {
    for (let i = 0; i < 4; i++) {
      const wx = 34 + i * 124;
      // Shutters
      cCtx.fillStyle = '#2b5f8c';
      cCtx.fillRect(wx - 16, rowY, 14, 62);
      cCtx.fillRect(wx + 48, rowY, 14, 62);
      bCtx.fillStyle = '#cfcfcf';
      bCtx.fillRect(wx - 16, rowY, 14, 62);
      bCtx.fillRect(wx + 48, rowY, 14, 62);

      // Glass interior (low roughness!)
      cCtx.fillStyle = '#1b2838';
      cCtx.fillRect(wx, rowY, 46, 62);
      cCtx.fillStyle = 'rgba(255,214,138,0.18)';
      cCtx.fillRect(wx + 4, rowY + 4, 18, 24);
      rCtx.fillStyle = '#262626';
      rCtx.fillRect(wx, rowY, 46, 62);

      // Wrought-iron balcony railing
      cCtx.strokeStyle = '#1a1d21';
      cCtx.lineWidth = 2.5;
      cCtx.strokeRect(wx - 6, rowY + 40, 58, 24);
      for (let rx = wx; rx <= wx + 46; rx += 9) {
        cCtx.beginPath();
        cCtx.moveTo(rx, rowY + 40);
        cCtx.lineTo(rx, rowY + 64);
        cCtx.stroke();
      }
    }
  }

  // Ground-floor Bab El Oued / Place 1er Mai colonnade arches
  for (let i = 0; i < 3; i++) {
    const cx = 86 + i * 170;
    cCtx.fillStyle = '#1c1816';
    cCtx.beginPath();
    cCtx.arc(cx, 434, 48, Math.PI, 0);
    cCtx.lineTo(cx + 48, 512);
    cCtx.lineTo(cx - 48, 512);
    cCtx.closePath();
    cCtx.fill();
    // Subtle warm shop light inside archway
    const sg = cCtx.createRadialGradient(cx, 456, 4, cx, 456, 44);
    sg.addColorStop(0, 'rgba(255,198,112,0.52)');
    sg.addColorStop(1, 'rgba(28,24,22,0)');
    cCtx.fillStyle = sg;
    cCtx.fillRect(cx - 48, 412, 96, 100);
  }

  return {
    map: applyTex(new THREE.CanvasTexture(col), anisotropy, true, 1, 1),
    bumpMap: applyTex(new THREE.CanvasTexture(bmp), anisotropy, false, 1, 1),
    roughnessMap: applyTex(new THREE.CanvasTexture(rgh), anisotropy, false, 1, 1),
  };
}

export function createPlazaTileTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cfc6b5';
  ctx.fillRect(0, 0, 256, 256);
  const step = 64;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      ctx.fillStyle = ((x + y) / step) % 2 === 0 ? '#dbd2c2' : '#c5baa6';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }
  ctx.strokeStyle = 'rgba(85,78,64,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 236, 236);
  return applyTex(new THREE.CanvasTexture(c), anisotropy, true, 8, 8);
}

export function createCasbahFacadeTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ebe4d6';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.2)' : 'rgba(145,132,112,0.18)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  // Damp moisture patina at wall base
  const d = ctx.createLinearGradient(0, 195, 0, 256);
  d.addColorStop(0, 'rgba(65,70,58,0)');
  d.addColorStop(1, 'rgba(58,64,52,0.44)');
  ctx.fillStyle = d;
  ctx.fillRect(0, 195, 256, 61);

  const drawWin = (wx: number, wy: number) => {
    ctx.fillStyle = '#256091';
    ctx.fillRect(wx - 12, wy, 10, 34);
    ctx.fillRect(wx + 24, wy, 10, 34);
    ctx.fillStyle = '#18222e';
    ctx.fillRect(wx, wy, 22, 34);
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(wx - 4, wy + 34, 30, 5);
  };
  drawWin(46, 52);
  drawWin(178, 52);
  drawWin(46, 146);
  drawWin(178, 146);
  ctx.fillStyle = '#1f547d';
  ctx.beginPath();
  ctx.arc(128, 210, 22, Math.PI, 0);
  ctx.lineTo(150, 256);
  ctx.lineTo(106, 256);
  ctx.closePath();
  ctx.fill();
  return applyTex(new THREE.CanvasTexture(c), anisotropy, true, 1, 1);
}

export function createGrandePosteFacadeTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2ede3';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#cfbe9e';
  ctx.fillRect(0, 12, 512, 16);
  ctx.fillRect(0, 118, 512, 10);
  ctx.fillStyle = '#16695b';
  ctx.fillRect(0, 28, 512, 8);
  for (let i = 0; i < 6; i++) {
    const cx = 42 + i * 84;
    ctx.fillStyle = '#241e1a';
    ctx.beginPath();
    ctx.arc(cx, 178, 24, Math.PI, 0);
    ctx.lineTo(cx + 24, 256);
    ctx.lineTo(cx - 24, 256);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#263a4d';
    ctx.beginPath();
    ctx.arc(cx, 74, 15, Math.PI, 0);
    ctx.lineTo(cx + 15, 108);
    ctx.lineTo(cx - 15, 108);
    ctx.closePath();
    ctx.fill();
  }
  return applyTex(new THREE.CanvasTexture(c), anisotropy, true, 1, 1);
}

export function createShopSignTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  accentColor: string,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8f5ee';
  ctx.font = 'bold 52px Cairo, sans-serif';
  ctx.fillText(title, 256, 78);
  ctx.fillStyle = accentColor;
  ctx.font = 'bold 26px Tajawal, sans-serif';
  ctx.fillText(subtitle, 256, 124);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWorldLabelSprite(text: string, colorHex: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(10, 18, 28, 0.82)';
  ctx.beginPath();
  ctx.roundRect(16, 12, 480, 72, 16);
  ctx.fill();
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f6f2e9';
  ctx.font = 'bold 34px Cairo, sans-serif';
  ctx.fillText(text, 256, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(13.5, 2.5, 1);
  sprite.renderOrder = 20;
  return sprite;
}
