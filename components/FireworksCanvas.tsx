'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export interface FireworksCanvasHandle {
  triggerFinale: () => void;
  launchBurstAt: (xRatio: number, yRatio: number, intensity?: number) => void;
}

interface FireworksCanvasProps {
  /** 'ambient' for gentle homepage elegance, 'calm' for login/admin, 'celebration' for revealed view */
  intensity?: 'ambient' | 'calm' | 'celebration';
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  size: number;
  color: string;
  gravity: number;
  drag: number;
  sparkle: boolean;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  trail: { x: number; y: number }[];
  power: number;
}

interface AmbientDust {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  baseAlpha: number;
  phase: number;
  speed: number;
  color: string;
}

const GOLD_PALETTE = ['#FCEAA7', '#F3D274', '#D4AF37', '#FFF5D6', '#E8C455', '#8DB4FF'];

export const FireworksCanvas = forwardRef<FireworksCanvasHandle, FireworksCanvasProps>(
  function FireworksCanvas({ intensity = 'ambient', className = '' }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const rocketsRef = useRef<Rocket[]>([]);
    const particlesRef = useRef<Particle[]>([]);
    const sizeRef = useRef<{ w: number; h: number }>({ w: 1200, h: 800 });

    const createBurst = (x: number, y: number, color: string, power = 1) => {
      const count = Math.floor((intensity === 'celebration' ? 70 : 52) * power);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
        const speed = (1.6 + Math.random() * 4.2) * power;
        const pick = Math.random() < 0.72 ? color : GOLD_PALETTE[Math.floor(Math.random() * GOLD_PALETTE.length)];
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.011 + Math.random() * 0.012,
          size: 1.2 + Math.random() * 2.1,
          color: pick,
          gravity: 0.042,
          drag: 0.98,
          sparkle: Math.random() < 0.45,
        });
      }
      // Inner glittering core
      const coreCount = Math.floor(18 * power);
      for (let i = 0; i < coreCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 1.6 * power;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.02 + Math.random() * 0.018,
          size: 1.1 + Math.random() * 1.4,
          color: '#FFF9E5',
          gravity: 0.015,
          drag: 0.96,
          sparkle: true,
        });
      }
    };

    const launchRocket = (xRatio?: number, targetYRatio?: number, power = 1) => {
      const { w, h } = sizeRef.current;
      const startX = xRatio !== undefined ? w * xRatio : w * (0.14 + Math.random() * 0.72);
      const targetY =
        targetYRatio !== undefined ? h * targetYRatio : h * (0.12 + Math.random() * 0.36);
      const distance = Math.max(120, h - targetY);
      const vy = -Math.sqrt(distance * 0.145) - Math.random() * 1.5;

      rocketsRef.current.push({
        x: startX,
        y: h + 10,
        vx: (Math.random() - 0.5) * 1.1,
        vy,
        targetY,
        color: GOLD_PALETTE[Math.floor(Math.random() * GOLD_PALETTE.length)],
        trail: [],
        power,
      });
    };

    useImperativeHandle(ref, () => ({
      triggerFinale: () => {
        const bursts = [
          { x: 0.5, y: 0.28, p: 1.35, d: 0 },
          { x: 0.25, y: 0.32, p: 1.15, d: 180 },
          { x: 0.75, y: 0.3, p: 1.15, d: 340 },
          { x: 0.38, y: 0.2, p: 1.25, d: 560 },
          { x: 0.62, y: 0.22, p: 1.25, d: 740 },
          { x: 0.5, y: 0.34, p: 1.45, d: 1020 },
          { x: 0.18, y: 0.24, p: 1.1, d: 1320 },
          { x: 0.82, y: 0.26, p: 1.1, d: 1520 },
        ];
        bursts.forEach((b) => {
          window.setTimeout(() => {
            const { w, h } = sizeRef.current;
            const color = GOLD_PALETTE[Math.floor(Math.random() * GOLD_PALETTE.length)];
            createBurst(w * b.x, h * b.y, color, b.p);
          }, b.d);
        });
      },
      launchBurstAt: (xRatio: number, yRatio: number, power = 1.1) => {
        const { w, h } = sizeRef.current;
        const color = GOLD_PALETTE[Math.floor(Math.random() * GOLD_PALETTE.length)];
        createBurst(w * xRatio, h * yRatio, color, power);
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const resize = () => {
        const w = window.innerWidth;
        const h = window.innerHeight;
        sizeRef.current = { w, h };
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resize();
      window.addEventListener('resize', resize);

      const dustCount = intensity === 'calm' ? 32 : 56;
      const dust: AmbientDust[] = Array.from({ length: dustCount }, () => ({
        x: Math.random() * sizeRef.current.w,
        y: Math.random() * sizeRef.current.h,
        r: 0.8 + Math.random() * 2.1,
        vy: -0.14 - Math.random() * 0.34,
        vx: (Math.random() - 0.5) * 0.16,
        baseAlpha: 0.16 + Math.random() * 0.48,
        phase: Math.random() * Math.PI * 2,
        speed: 0.015 + Math.random() * 0.025,
        color: Math.random() < 0.85 ? '#F3D274' : '#A9C4FF',
      }));

      let lastLaunch = performance.now();
      const launchInterval =
        intensity === 'celebration' ? 1450 : intensity === 'ambient' ? 2350 : 6500;

      // Kick off one subtle welcome burst on ambient homepage
      if (!prefersReduced && intensity === 'ambient') {
        window.setTimeout(() => launchRocket(0.22, 0.24, 0.92), 300);
        window.setTimeout(() => launchRocket(0.78, 0.22, 0.95), 950);
      }

      let rafId = 0;
      const animate = (now: number) => {
        const { w, h } = sizeRef.current;
        ctx.clearRect(0, 0, w, h);

        // Draw floating golden dust particles
        for (const p of dust) {
          p.phase += p.speed;
          if (!prefersReduced) {
            p.x += p.vx + Math.sin(p.phase * 0.6) * 0.08;
            p.y += p.vy;
            if (p.y < -8) {
              p.y = h + 8;
              p.x = Math.random() * w;
            }
            if (p.x < -8) p.x = w + 8;
            if (p.x > w + 8) p.x = -8;
          }
          const twinkle = 0.55 + Math.sin(p.phase) * 0.45;
          ctx.save();
          ctx.globalAlpha = p.baseAlpha * twinkle;
          ctx.fillStyle = p.color;
          ctx.shadowBlur = p.r > 1.8 ? 10 : 5;
          ctx.shadowColor = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Launch ambient rockets
        if (!prefersReduced && now - lastLaunch > launchInterval) {
          lastLaunch = now + (Math.random() - 0.5) * 600;
          if (intensity === 'celebration') {
            launchRocket(undefined, undefined, 0.9 + Math.random() * 0.35);
          } else if (intensity === 'ambient') {
            launchRocket(undefined, undefined, 0.78 + Math.random() * 0.3);
          } else if (Math.random() < 0.45) {
            launchRocket(undefined, 0.22, 0.68);
          }
        }

        // Update rockets
        for (let i = rocketsRef.current.length - 1; i >= 0; i--) {
          const r = rocketsRef.current[i];
          r.trail.push({ x: r.x, y: r.y });
          if (r.trail.length > 9) r.trail.shift();

          r.x += r.vx;
          r.y += r.vy;
          r.vy += 0.08;

          // Draw trail
          for (let t = 0; t < r.trail.length; t++) {
            const tp = r.trail[t];
            const ratio = (t + 1) / r.trail.length;
            ctx.save();
            ctx.globalAlpha = ratio * 0.55;
            ctx.fillStyle = r.color;
            ctx.beginPath();
            ctx.arc(tp.x, tp.y, ratio * 2.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          if (r.y <= r.targetY || r.vy >= -0.3) {
            createBurst(r.x, r.y, r.color, r.power);
            rocketsRef.current.splice(i, 1);
          }
        }

        // Update burst particles
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
          const p = particlesRef.current[i];
          p.vx *= p.drag;
          p.vy *= p.drag;
          p.vy += p.gravity;
          p.x += p.vx;
          p.y += p.vy;
          p.alpha -= p.decay;

          if (p.alpha <= 0.02) {
            particlesRef.current.splice(i, 1);
            continue;
          }

          ctx.save();
          const flicker = p.sparkle ? 0.65 + Math.random() * 0.35 : 1;
          ctx.globalAlpha = Math.max(0, p.alpha * flicker);
          ctx.fillStyle = p.color;
          ctx.shadowBlur = 9;
          ctx.shadowColor = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * Math.max(0.35, p.alpha), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        rafId = window.requestAnimationFrame(animate);
      };

      rafId = window.requestAnimationFrame(animate);

      return () => {
        window.cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
      };
    }, [intensity]);

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-0 ${className}`}
      />
    );
  }
);
