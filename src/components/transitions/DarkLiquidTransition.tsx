import { useEffect, useRef } from 'react';
import {
  DEFAULT_TRANSITION_CONFIG,
  type TransitionPhase,
} from './transitionTypes';

interface DarkLiquidTransitionProps {
  phase: TransitionPhase;
  reducedMotion: boolean;
  label?: string;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Overlay procedural em Canvas 2D representando uma onda viscosa de escuridão
 * que cobre 100% da tela antes da troca de rota e recua na revelação.
 * Zero inline styles e suporte nativo a prefers-reduced-motion.
 */
export function DarkLiquidTransition({
  phase,
  reducedMotion,
  label = 'Adentrando a escola...',
}: DarkLiquidTransitionProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef<TransitionPhase>(phase);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    if (phase === 'IDLE' || reducedMotion) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const phaseStartedAt = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    const drawLiquidLayer = (
      w: number,
      h: number,
      progress: number,
      timeSec: number,
      waveAmp: number,
      phaseShift: number,
      fillStyle: string
    ) => {
      if (progress >= 0.995) {
        ctx.fillStyle = fillStyle;
        ctx.fillRect(0, 0, w, h);
        return;
      }

      const margin = waveAmp * 1.8;
      const baseTop = h + margin - (h + margin * 2) * progress;

      ctx.beginPath();
      ctx.moveTo(0, h);
      const steps = 42;
      for (let i = 0; i <= steps; i++) {
        const nx = i / steps;
        const x = nx * w;
        const wave1 = Math.sin(nx * 6.5 + timeSec * 4.2 + phaseShift) * waveAmp;
        const wave2 =
          Math.cos(nx * 13.0 - timeSec * 3.1 + phaseShift * 1.7) *
          (waveAmp * 0.45);
        const tendril =
          Math.sin(nx * 21.0 + timeSec * 5.6) *
          (waveAmp * 0.25) *
          (1 - Math.abs(progress - 0.5) * 1.4);
        const y = baseTop + wave1 + wave2 + tendril;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
    };

    const render = (now: number) => {
      const activePhase = phaseRef.current;
      if (activePhase === 'IDLE') {
        return;
      }

      const w = canvas.width;
      const h = canvas.height;
      const elapsed = now - phaseStartedAt;
      const timeSec = now * 0.001;

      ctx.clearRect(0, 0, w, h);

      let progress = 1;
      if (activePhase === 'CLOSING') {
        const raw = Math.min(
          1,
          elapsed / DEFAULT_TRANSITION_CONFIG.closeDurationMs
        );
        progress = easeInOutCubic(raw);
      } else if (activePhase === 'COVERED') {
        progress = 1;
      } else if (activePhase === 'OPENING') {
        const raw = Math.min(
          1,
          elapsed / DEFAULT_TRANSITION_CONFIG.openDurationMs
        );
        progress = 1 - easeInOutCubic(raw);
      }

      const amplitude = Math.max(18, h * 0.045);

      // Camada posterior viscosa com leve brilho abissal
      drawLiquidLayer(
        w,
        h,
        Math.min(1, progress * 1.06),
        timeSec,
        amplitude * 1.25,
        0.4,
        'rgba(10, 14, 24, 0.92)'
      );

      // Camada principal de tinta negra densa
      drawLiquidLayer(
        w,
        h,
        progress,
        timeSec,
        amplitude,
        2.1,
        '#020306'
      );

      if (activePhase !== 'COVERED' || progress < 1) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [phase, reducedMotion]);

  if (phase === 'IDLE') {
    return null;
  }

  return (
    <div
      role="presentation"
      aria-busy="true"
      aria-label={label}
      className={`fixed inset-0 z-50 pointer-events-auto select-none flex items-center justify-center ${
        reducedMotion
          ? `bg-[#020306] transition-opacity duration-150 ${
              phase === 'OPENING' ? 'opacity-0' : 'opacity-100'
            }`
          : ''
      }`}
    >
      {!reducedMotion && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full block"
          aria-hidden="true"
        />
      )}

      {phase === 'COVERED' && (
        <p className="relative z-10 font-mono-tabular text-xs tracking-[0.22em] uppercase text-slate-400/90 animate-pulse px-4 text-center">
          {label}
        </p>
      )}
    </div>
  );
}
