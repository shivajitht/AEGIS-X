import * as THREE from 'three';

export interface CityPBRTextures {
  glassFacadeColor: THREE.CanvasTexture;
  glassFacadeEmissive: THREE.CanvasTexture;
  industrialSteel: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function wrapRepeat(tex: THREE.CanvasTexture, rx: number, ry: number, srgb = true): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates crisp procedural PBR textures once on the client (zero external downloads,
 * zero paid assets, 100% Vercel-safe).
 */
export function createCityPBRTextures(): CityPBRTextures {
  // 1. Nighttime Architectural Curtain-Wall Glass (Color + Lit Window Emissive)
  const [gColC, gCol] = makeCanvas(256, 512);
  const [gEmC, gEm] = makeCanvas(256, 512);
  gCol.fillStyle = '#0f2238';
  gCol.fillRect(0, 0, 256, 512);
  gEm.fillStyle = '#000000';
  gEm.fillRect(0, 0, 256, 512);

  const cols = 8;
  const rows = 24;
  const cw = 256 / cols;
  const ch = 512 / rows;

  for (let r = 0; r < rows; r++) {
    // Architectural spandrel band between floors
    gCol.fillStyle = '#1e293b';
    gCol.fillRect(0, r * ch, 256, 4);
    for (let c = 0; c < cols; c++) {
      const seed = Math.sin((r * 13.7 + c * 29.3) * 1.13) * 43758.5453;
      const rand = seed - Math.floor(seed);

      // Base glass variation
      const shade = 20 + Math.floor(rand * 28);
      gCol.fillStyle = `rgb(${shade}, ${shade + 22}, ${shade + 48})`;
      gCol.fillRect(c * cw + 3, r * ch + 5, cw - 6, ch - 8);

      // Subtle window mullion line
      gCol.fillStyle = '#0c192c';
      gCol.fillRect(c * cw, r * ch, 2, ch);

      // Realistic lit office windows (~38% lit, mix of cool cyan/white & warm amber interiors)
      if (rand > 0.62) {
        const isWarm = rand > 0.84;
        const lum = 0.45 + ((rand * 17) % 1) * 0.55;
        gEm.fillStyle = isWarm
          ? `rgba(253, 224, 155, ${lum.toFixed(2)})`
          : `rgba(125, 211, 252, ${lum.toFixed(2)})`;
        gEm.fillRect(c * cw + 4, r * ch + 6, cw - 8, ch - 10);
      }
    }
  }
  const glassFacadeColor = wrapRepeat(new THREE.CanvasTexture(gColC), 1, 1, true);
  const glassFacadeEmissive = wrapRepeat(new THREE.CanvasTexture(gEmC), 1, 1, true);

  // 2. Brushed Industrial Steel Plating (rivets, seams, subtle weathering)
  const [stC, st] = makeCanvas(256, 256);
  st.fillStyle = '#475569';
  st.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 640; i++) {
    const y = (i * 19) % 256;
    const v = 64 + ((i * 31) % 34);
    st.fillStyle = `rgba(${v},${v + 8},${v + 16},0.16)`;
    st.fillRect(0, y, 256, 1);
  }
  st.strokeStyle = 'rgba(15,23,42,0.55)';
  st.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) {
    st.beginPath();
    st.moveTo(x, 0);
    st.lineTo(x, 256);
    st.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    st.beginPath();
    st.moveTo(0, y);
    st.lineTo(256, y);
    st.stroke();
  }
  const industrialSteel = wrapRepeat(new THREE.CanvasTexture(stC), 2, 2, true);

  // 3. Architectural Poured Concrete (subtle expansion joints & grit)
  const [coC, co] = makeCanvas(256, 256);
  co.fillStyle = '#334155';
  co.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const px = (i * 73) % 256;
    const py = (i * 137) % 256;
    const v = 42 + ((i * 17) % 36);
    co.fillStyle = `rgba(${v},${v + 4},${v + 10},0.22)`;
    co.fillRect(px, py, 3, 3);
  }
  co.strokeStyle = 'rgba(15,23,42,0.45)';
  co.lineWidth = 2;
  for (let p = 0; p <= 256; p += 128) {
    co.beginPath();
    co.moveTo(p, 0);
    co.lineTo(p, 256);
    co.stroke();
    co.beginPath();
    co.moveTo(0, p);
    co.lineTo(256, p);
    co.stroke();
  }
  const concrete = wrapRepeat(new THREE.CanvasTexture(coC), 2, 2, true);

  // 4. Asphalt Highway Aggregate Texture
  const [asC, as] = makeCanvas(256, 256);
  as.fillStyle = '#0f172a';
  as.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const px = (i * 97) % 256;
    const py = (i * 53) % 256;
    const v = 18 + ((i * 23) % 26);
    as.fillStyle = `rgba(${v},${v + 4},${v + 10},0.35)`;
    as.fillRect(px, py, 2, 2);
  }
  // Subtle wheel-track wear polish bands
  as.fillStyle = 'rgba(51,65,85,0.22)';
  as.fillRect(48, 0, 32, 256);
  as.fillRect(176, 0, 32, 256);
  const asphalt = wrapRepeat(new THREE.CanvasTexture(asC), 1, 6, true);

  // 5. Nighttime River Water Ripple Texture
  const [wC, w] = makeCanvas(256, 256);
  const grad = w.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#021c33');
  grad.addColorStop(0.5, '#07456b');
  grad.addColorStop(1, '#021c33');
  w.fillStyle = grad;
  w.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const rx = (i * 41) % 256;
    const ry = (i * 79) % 256;
    w.fillStyle = i % 3 === 0 ? 'rgba(125,211,252,0.22)' : 'rgba(14,165,233,0.16)';
    w.fillRect(rx, ry, 28 + (i % 24), 2);
  }
  const waterRipple = wrapRepeat(new THREE.CanvasTexture(wC), 12, 1, true);

  return {
    glassFacadeColor,
    glassFacadeEmissive,
    industrialSteel,
    concrete,
    asphalt,
    waterRipple,
    dispose: () => {
      glassFacadeColor.dispose();
      glassFacadeEmissive.dispose();
      industrialSteel.dispose();
      concrete.dispose();
      asphalt.dispose();
      waterRipple.dispose();
    },
  };
}
