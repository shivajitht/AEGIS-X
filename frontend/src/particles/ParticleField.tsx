import React, { useEffect, useRef } from 'react';
import type { Sector } from '../types';

export type QualityTier = 'low' | 'medium' | 'high' | 'ultra';
export type FormationMode = 'matrix' | 'vortex' | 'wave' | 'alert';

interface DeepParticle {
  x: number; // 3D world space centered at 0
  y: number;
  z: number; // depth (0.15 .. 1.8)
  vx: number;
  vy: number;
  vz: number;
  r: number;
  bright: number;
  sector: Sector;
  color: string;
  phase: number;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
}

const SECTOR_COLORS: Record<Sector, string> = {
  power: '#FBBF24',
  water: '#22D3EE',
  healthcare: '#34D399',
  transport: '#A78BFA',
  emergency: '#FB7185',
};

const SECTORS: Sector[] = ['power', 'water', 'healthcare', 'transport', 'emergency'];

export function detectRecommendedQuality(): QualityTier {
  if (typeof navigator === 'undefined') return 'high';
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as any).deviceMemory || 8;
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  if (isMobile || cores <= 2 || mem <= 2) return 'low';
  if (cores <= 4 || mem <= 4) return 'medium';
  if (cores >= 8 && mem >= 8) return 'ultra';
  return 'high';
}

export const ParticleField: React.FC<{
  quality?: QualityTier;
  alertLevel?: 'NORMAL' | 'WARNING' | 'CRITICAL';
  formation?: FormationMode;
  reducedMotion?: boolean;
  className?: string;
  interactive?: boolean;
  rippleTrigger?: number;
}> = ({
  quality = 'high',
  alertLevel = 'NORMAL',
  formation = 'wave',
  reducedMotion = false,
  className = '',
  interactive = true,
  rippleTrigger = 0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: -9999, y: -9999, active: false });
  const ripplesRef = useRef<Ripple[]>([]);
  const alertRef = useRef(alertLevel);
  const formationRef = useRef(formation);

  useEffect(() => {
    alertRef.current = alertLevel;
  }, [alertLevel]);

  useEffect(() => {
    formationRef.current = formation;
  }, [formation]);

  // External ripple burst trigger (e.g. when a threat/critical alert fires)
  useEffect(() => {
    if (rippleTrigger <= 0 || reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    ripplesRef.current.push({
      x: (canvas.offsetWidth || window.innerWidth) * 0.5,
      y: (canvas.offsetHeight || window.innerHeight) * 0.42,
      r: 18,
      maxR: Math.max(canvas.offsetWidth || 1000, canvas.offsetHeight || 700) * 0.72,
      color: alertRef.current === 'CRITICAL' ? '#F43F5E' : alertRef.current === 'WARNING' ? '#F59E0B' : '#22D3EE',
      alpha: 0.7,
    });
  }, [rippleTrigger, reducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    // Thousands of ambient depth dust particles + crisp interconnected network nodes
    const presets: Record<QualityTier, { net: number; deep: number; linkDist: number; glowPass: boolean }> = {
      low: { net: 75, deep: 240, linkDist: 92, glowPass: false },
      medium: { net: 135, deep: 650, linkDist: 108, glowPass: true },
      high: { net: 210, deep: 1350, linkDist: 120, glowPass: true },
      ultra: { net: 290, deep: 2400, linkDist: 132, glowPass: true },
    };
    const cfg = presets[quality] || presets.high;
    const netCount = reducedMotion ? 45 : cfg.net;
    const deepCount = reducedMotion ? 160 : cfg.deep;

    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, quality === 'ultra' ? 2 : 1.5);
      width = canvas.offsetWidth || window.innerWidth;
      height = canvas.offsetHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // 1. Ambient 3D starfield / digital energy motes (ultra-fast bulk array rendering)
    const deepX = new Float32Array(deepCount);
    const deepY = new Float32Array(deepCount);
    const deepZ = new Float32Array(deepCount);
    const deepPhase = new Float32Array(deepCount);
    const deepSize = new Float32Array(deepCount);
    const deepTint = new Uint8Array(deepCount);

    for (let i = 0; i < deepCount; i++) {
      deepX[i] = (Math.random() - 0.5) * 2.2;
      deepY[i] = (Math.random() - 0.5) * 1.8;
      deepZ[i] = Math.random() * 1.65 + 0.15;
      deepPhase[i] = Math.random() * Math.PI * 2;
      deepSize[i] = Math.random() * 1.5 + 0.45;
      deepTint[i] = i % 5;
    }

    // 2. Interconnected intelligent network nodes
    const netNodes: DeepParticle[] = Array.from({ length: netCount }, (_, i) => {
      const sector = SECTORS[i % SECTORS.length];
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        z: Math.random() * 1.0 + 0.35,
        vx: (Math.random() - 0.5) * 0.65,
        vy: (Math.random() - 0.5) * 0.65,
        vz: (Math.random() - 0.5) * 0.002,
        r: Math.random() * 1.85 + 0.9,
        bright: 0.55 + Math.random() * 0.45,
        sector,
        color: SECTOR_COLORS[sector],
        phase: Math.random() * Math.PI * 2,
      };
    });

    const onMove = (cx: number, cy: number) => {
      const rect = canvas.getBoundingClientRect();
      pointerRef.current.x = cx - rect.left;
      pointerRef.current.y = cy - rect.top;
      pointerRef.current.active = true;
    };

    const spawnBurst = (cx: number, cy: number) => {
      if (reducedMotion) return;
      const rect = canvas.getBoundingClientRect();
      const bx = cx - rect.left;
      const by = cy - rect.top;
      ripplesRef.current.push({
        x: bx,
        y: by,
        r: 8,
        maxR: 260,
        color: alertRef.current === 'CRITICAL' ? '#F43F5E' : '#22D3EE',
        alpha: 0.72,
      });
      // Push nearby particles radially for explosive tactile feel
      for (let i = 0; i < netNodes.length; i++) {
        const p = netNodes[i];
        const dx = p.x - bx;
        const dy = p.y - by;
        const d = Math.hypot(dx, dy);
        if (d > 1 && d < 220) {
          const impulse = ((220 - d) / 220) * 5.2;
          p.vx += (dx / d) * impulse;
          p.vy += (dy / d) * impulse;
        }
      }
    };

    const handleMouseMove = (e: MouseEvent) => onMove(e.clientX, e.clientY);
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) onMove(e.touches[0].clientX, e.touches[0].clientY);
    };
    const handleClick = (e: MouseEvent) => spawnBurst(e.clientX, e.clientY);
    const handleLeave = () => {
      pointerRef.current.active = false;
    };

    window.addEventListener('resize', resize);
    if (interactive) {
      window.addEventListener('mousemove', handleMouseMove, { passive: true });
      window.addEventListener('touchmove', handleTouchMove, { passive: true });
      window.addEventListener('click', handleClick, { passive: true });
      window.addEventListener('mouseleave', handleLeave);
      window.addEventListener('touchend', handleLeave);
    }

    let raf = 0;
    let t = 0;
    const tintPalette = ['#22D3EE', '#38BDF8', '#34D399', '#818CF8', '#FBBF24'];

    const render = () => {
      const alert = alertRef.current;
      const mode = alert === 'CRITICAL' ? 'alert' : formationRef.current;
      const speedMul = alert === 'CRITICAL' ? 1.85 : alert === 'WARNING' ? 1.28 : 1.0;
      t += 0.012 * speedMul;

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const ptr = pointerRef.current;
      const pxNorm = ptr.active ? (ptr.x - cx) / Math.max(cx, 1) : 0;
      const pyNorm = ptr.active ? (ptr.y - cy) / Math.max(cy, 1) : 0;

      // === LAYER 1: Ambient Flowing 3D Digital Energy Field (hundreds–thousands of motes) ===
      for (let i = 0; i < deepCount; i++) {
        if (!reducedMotion) {
          deepZ[i] -= 0.0022 * speedMul;
          if (deepZ[i] <= 0.14) {
            deepZ[i] = 1.8;
            deepX[i] = (Math.random() - 0.5) * 2.2;
            deepY[i] = (Math.random() - 0.5) * 1.8;
          }
        }
        const z = deepZ[i];
        const inv = 1 / z;
        const waveY = Math.sin(deepX[i] * 2.6 + t * 1.6 + deepPhase[i]) * 0.06;
        const sx = cx + (deepX[i] - pxNorm * 0.14) * width * 0.48 * inv;
        const sy = cy + (deepY[i] + waveY - pyNorm * 0.12) * height * 0.48 * inv;
        if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;

        const alpha = Math.min(0.85, (1.85 - z) * 0.42);
        const rad = Math.max(0.5, deepSize[i] * inv * 0.72);
        ctx.fillStyle = alert === 'CRITICAL' && deepTint[i] === 4 ? '#FB7185' : tintPalette[deepTint[i]];
        ctx.globalAlpha = alpha * (0.65 + 0.35 * Math.sin(t * 2.4 + deepPhase[i]));
        ctx.fillRect(sx, sy, rad, rad);
      }
      ctx.globalAlpha = 1;

      // === LAYER 2: Flowing Energy Sine Waves (subtle atmospheric ribbons) ===
      if (cfg.glowPass && !reducedMotion) {
        const waveColor = alert === 'CRITICAL' ? 'rgba(244,63,94,0.16)' : alert === 'WARNING' ? 'rgba(245,158,11,0.13)' : 'rgba(34,211,238,0.11)';
        ctx.lineWidth = 1.15;
        ctx.strokeStyle = waveColor;
        for (let w = 0; w < 2; w++) {
          ctx.beginPath();
          const baseY = height * (0.34 + w * 0.34);
          for (let x = 0; x <= width; x += 28) {
            const y =
              baseY +
              Math.sin(x * 0.0055 + t * (1.1 + w * 0.45) + w * 2.1) * 34 +
              Math.cos(x * 0.011 - t * 0.7) * 14;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }

      // === LAYER 3: Organic Interconnected Network Particles ===
      for (let i = 0; i < netNodes.length; i++) {
        const p = netNodes[i];
        if (!reducedMotion) {
          if (mode === 'vortex' || mode === 'alert') {
            const dx = cx - p.x;
            const dy = cy - p.y;
            const dist = Math.hypot(dx, dy) + 1;
            const tangent = mode === 'alert' ? 0.055 : 0.032;
            p.vx += ((-dy / dist) * tangent + (dx / dist) * 0.008 * Math.sin(t + p.phase));
            p.vy += ((dx / dist) * tangent + (dy / dist) * 0.008 * Math.sin(t + p.phase));
          } else {
            // Organic curl-like flowing drift
            const angle = Math.sin(p.x * 0.004 + t * 0.65) + Math.cos(p.y * 0.004 - t * 0.55);
            p.vx += Math.cos(angle) * 0.016;
            p.vy += Math.sin(angle) * 0.016;
          }

          if (interactive && ptr.active) {
            const dx = ptr.x - p.x;
            const dy = ptr.y - p.y;
            const dSq = dx * dx + dy * dy;
            if (dSq > 1 && dSq < 32400) {
              const d = Math.sqrt(dSq);
              const pull = (1 - d / 180) * 0.095;
              p.vx += (dx / d) * pull;
              p.vy += (dy / d) * pull;
            }
          }

          p.vx *= 0.968;
          p.vy *= 0.968;
          p.x += p.vx * p.z * speedMul;
          p.y += p.vy * p.z * speedMul;
          p.z += p.vz;
          if (p.z < 0.32 || p.z > 1.38) p.vz *= -1;
        }

        if (p.x < -16) p.x = width + 16;
        if (p.x > width + 16) p.x = -16;
        if (p.y < -16) p.y = height + 16;
        if (p.y > height + 16) p.y = -16;
      }

      // Draw dynamic constellation filaments
      const maxDistSq = cfg.linkDist * cfg.linkDist;
      ctx.lineWidth = 0.72;
      for (let i = 0; i < netNodes.length; i++) {
        const a = netNodes[i];
        const nearPtr = ptr.active && Math.hypot(a.x - ptr.x, a.y - ptr.y) < 170;
        const limit = Math.min(netNodes.length, i + 26);
        for (let j = i + 1; j < limit; j++) {
          const b = netNodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < maxDistSq) {
            const ratio = 1 - Math.sqrt(dSq) / cfg.linkDist;
            const alpha = ratio * (nearPtr ? 0.42 : alert === 'CRITICAL' ? 0.25 : 0.16);
            ctx.strokeStyle =
              alert === 'CRITICAL'
                ? `rgba(244,63,94,${alpha})`
                : nearPtr
                ? `rgba(103,232,249,${alpha})`
                : `rgba(56,189,248,${alpha})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Draw glowing multi-size network particles
      for (let i = 0; i < netNodes.length; i++) {
        const p = netNodes[i];
        const col = alert === 'CRITICAL' && p.sector === 'power' ? '#FB7185' : p.color;
        const size = p.r * p.z * (0.85 + 0.15 * Math.sin(t * 2.8 + p.phase));

        if (cfg.glowPass) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, size * 2.8, 0, Math.PI * 2);
          ctx.fillStyle = `${col}24`;
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.globalAlpha = Math.min(1, p.bright * p.z * 0.85);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // === LAYER 4: Interactive Energy Ripples & Click Explosions ===
      for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
        const rp = ripplesRef.current[i];
        rp.r += (rp.maxR - rp.r) * 0.055 + 2.6;
        rp.alpha *= 0.945;
        if (rp.alpha < 0.02 || rp.r > rp.maxR) {
          ripplesRef.current.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = rp.color;
        ctx.globalAlpha = rp.alpha;
        ctx.lineWidth = 2.0;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Mouse-responsive atmospheric volumetric spotlight
      if (interactive && ptr.active) {
        const rad = 180;
        const grad = ctx.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, rad);
        grad.addColorStop(
          0,
          alert === 'CRITICAL' ? 'rgba(244,63,94,0.14)' : alert === 'WARNING' ? 'rgba(245,158,11,0.12)' : 'rgba(34,211,238,0.13)'
        );
        grad.addColorStop(1, 'rgba(34,211,238,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ptr.x, ptr.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        raf = window.requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('click', handleClick);
      window.removeEventListener('mouseleave', handleLeave);
      window.removeEventListener('touchend', handleLeave);
    };
  }, [quality, reducedMotion, interactive]);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none h-full w-full ${className}`}
      aria-hidden="true"
    />
  );
};
