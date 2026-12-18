import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { AlienAudioEngine } from '../audio/audioEngine';
import { SKIN_THEMES, SkinColorTheme, VisualizerMode } from '../types/audio';

interface VisualizerStageProps {
  engine: AlienAudioEngine;
  isPlaying: boolean;
  mode: VisualizerMode;
  onModeChange: (mode: VisualizerMode) => void;
  theme: SkinColorTheme;
  trackTitle?: string;
}

const VISUALIZER_MODES: { id: VisualizerMode; label: string }[] = [
  { id: 'bars', label: 'Barre & Picchi' },
  { id: 'scope', label: 'Oscilloscopio' },
  { id: 'alchemy', label: 'Alchimia' },
  { id: 'starfield', label: 'Campo Stellare' },
  { id: 'radial', label: 'Impulso Alien' },
];

interface Star {
  x: number;
  y: number;
  z: number;
  pz: number;
}

export const VisualizerStage: React.FC<VisualizerStageProps> = ({
  engine,
  isPlaying,
  mode,
  onModeChange,
  theme,
  trackTitle,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const palette = SKIN_THEMES[theme];

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted inside sandboxed iframe; ignore gracefully
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = 600;
    let height = 260;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(240, rect.width);
      height = Math.max(180, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const binCount = 1024;
    const freqData = new Uint8Array(new ArrayBuffer(binCount));
    const timeData = new Uint8Array(new ArrayBuffer(binCount));

    // Peak-hold state for Bars mode
    const barCount = 40;
    const peaks = new Float32Array(barCount);
    const peakFall = new Float32Array(barCount);

    // Starfield state
    const stars: Star[] = Array.from({ length: 140 }, () => {
      const z = Math.random() * 900 + 80;
      return {
        x: (Math.random() - 0.5) * 1400,
        y: (Math.random() - 0.5) * 900,
        z,
        pz: z,
      };
    });

    let phase = 0;

    const draw = () => {
      animId = requestAnimationFrame(draw);
      phase += isPlaying ? 0.032 : 0.008;

      const hasFreq = engine.getFrequencyData(freqData);
      const hasTime = engine.getTimeDomainData(timeData);

      // Compute band energies
      let bass = 0;
      let mid = 0;
      let treble = 0;
      if (hasFreq && isPlaying) {
        for (let i = 0; i < 14; i++) bass += freqData[i];
        for (let i = 14; i < 90; i++) mid += freqData[i];
        for (let i = 90; i < 280; i++) treble += freqData[i];
        bass /= 14 * 255;
        mid /= 76 * 255;
        treble /= 190 * 255;
      }

      // Fade trail for alchemy/starfield vs clean dark obsidian clear
      if (mode === 'alchemy' || mode === 'starfield') {
        ctx.fillStyle = 'rgba(2, 6, 15, 0.28)';
        ctx.fillRect(0, 0, width, height);
      } else {
        ctx.fillStyle = '#030712';
        ctx.fillRect(0, 0, width, height);
      }

      // Subtle calibration grid background
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.22)';
      ctx.lineWidth = 1;
      const gridStep = 36;
      ctx.beginPath();
      for (let gx = gridStep; gx < width; gx += gridStep) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }
      for (let gy = gridStep; gy < height; gy += gridStep) {
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
      }
      ctx.stroke();

      if (mode === 'bars') {
        const padX = 18;
        const usableW = width - padX * 2;
        const gap = 4;
        const barW = Math.max(4, (usableW - gap * (barCount - 1)) / barCount);
        const baselineY = height * 0.78;
        const maxBarH = height * 0.64;

        for (let i = 0; i < barCount; i++) {
          // Logarithmic frequency mapping
          const idxStart = Math.floor(Math.pow(i / barCount, 1.65) * 320);
          const idxEnd = Math.max(idxStart + 1, Math.floor(Math.pow((i + 1) / barCount, 1.65) * 320));
          let avg = 0;
          if (hasFreq && isPlaying) {
            for (let j = idxStart; j < idxEnd; j++) avg += freqData[j];
            avg = avg / ((idxEnd - idxStart) * 255);
          } else {
            avg = 0.04 + 0.025 * Math.sin(phase * 1.5 + i * 0.35);
          }

          const val = Math.min(1, Math.pow(avg, 0.88) * 1.15);
          if (val >= peaks[i]) {
            peaks[i] = val;
            peakFall[i] = 0;
          } else {
            peakFall[i] += 0.0012;
            peaks[i] = Math.max(0, peaks[i] - peakFall[i]);
          }

          const x = padX + i * (barW + gap);
          const h = val * maxBarH;

          // Segmented LED bar blocks (WMP style)
          const segH = 4;
          const segGap = 2;
          const totalSegs = Math.floor(h / (segH + segGap));
          for (let s = 0; s < totalSegs; s++) {
            const sy = baselineY - (s + 1) * (segH + segGap);
            const ratio = s / (maxBarH / (segH + segGap));
            ctx.fillStyle =
              ratio > 0.82 ? '#ffffff' : ratio > 0.55 ? palette.bright : palette.primary;
            ctx.fillRect(x, sy, barW, segH);
          }

          // Subtle mirror reflection below baseline
          const reflSegs = Math.min(5, Math.floor(totalSegs * 0.45));
          for (let s = 0; s < reflSegs; s++) {
            const sy = baselineY + 4 + s * (segH + segGap);
            ctx.fillStyle = `rgba(${palette.rgb}, ${0.22 - s * 0.04})`;
            ctx.fillRect(x, sy, barW, segH);
          }

          // Falling white peak cap
          const peakY = baselineY - peaks[i] * maxBarH - 4;
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(x, peakY, barW, 2.5);
        }

        // Baseline horizon glow
        ctx.fillStyle = `rgba(${palette.rgb}, 0.35)`;
        ctx.fillRect(padX, baselineY, usableW, 1.5);
      } else if (mode === 'scope') {
        const midY = height / 2;
        // Center zero-line
        ctx.strokeStyle = `rgba(${palette.rgb}, 0.25)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, midY);
        ctx.lineTo(width, midY);
        ctx.stroke();

        // Outer phosphor glow wave
        ctx.save();
        ctx.shadowColor = palette.primary;
        ctx.shadowBlur = 14;
        ctx.strokeStyle = palette.bright;
        ctx.lineWidth = 2.4;
        ctx.beginPath();

        const points = 240;
        for (let i = 0; i <= points; i++) {
          const x = (i / points) * width;
          let sample = 0;
          if (hasTime && isPlaying) {
            const tIdx = Math.floor((i / points) * (timeData.length - 1));
            sample = (timeData[tIdx] - 128) / 128;
          } else {
            sample = Math.sin(phase * 2 + i * 0.06) * 0.08 * Math.cos(i * 0.02);
          }
          const y = midY + sample * (height * 0.38);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();

        // Secondary harmonic trace
        ctx.strokeStyle = `rgba(${palette.rgb}, 0.42)`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i <= 180; i++) {
          const x = (i / 180) * width;
          let sample = 0;
          if (hasTime && isPlaying) {
            const tIdx = Math.floor((i / 180) * (timeData.length - 1));
            sample = ((timeData[tIdx] - 128) / 128) * 0.55;
          } else {
            sample = Math.cos(phase * 1.5 + i * 0.04) * 0.04;
          }
          const y = midY - sample * (height * 0.38);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else if (mode === 'alchemy') {
        const cx = width / 2;
        const cy = height / 2;
        const baseR = Math.min(width, height) * 0.28;

        // Concentric kaleidoscopic rings
        const ringCount = 5;
        for (let r = 0; r < ringCount; r++) {
          const radius = baseR * (0.35 + r * 0.24) * (1 + bass * 0.32);
          const lobes = 6 + r * 2;
          const rot = phase * (r % 2 === 0 ? 1 : -1) * (0.5 + r * 0.15);

          ctx.save();
          ctx.strokeStyle = r % 2 === 0 ? palette.bright : palette.primary;
          ctx.globalAlpha = 0.72 - r * 0.1;
          ctx.lineWidth = 1.8;
          ctx.shadowColor = palette.primary;
          ctx.shadowBlur = 12;
          ctx.beginPath();

          const steps = 120;
          for (let s = 0; s <= steps; s++) {
            const a = (s / steps) * Math.PI * 2;
            const wobble =
              Math.sin(a * lobes + rot * 3) * (8 + mid * 24) +
              Math.cos(a * (lobes - 2) - rot * 2) * (4 + treble * 16);
            const rr = radius + wobble;
            const px = cx + Math.cos(a + rot) * rr;
            const py = cy + Math.sin(a + rot) * rr;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
      } else if (mode === 'starfield') {
        const cx = width / 2;
        const cy = height / 2;
        const speed = isPlaying ? 5 + bass * 26 + mid * 10 : 1.5;

        for (const star of stars) {
          star.pz = star.z;
          star.z -= speed;
          if (star.z <= 1) {
            star.z = 920;
            star.pz = 920;
            star.x = (Math.random() - 0.5) * 1400;
            star.y = (Math.random() - 0.5) * 900;
          }

          const sx = cx + (star.x / star.z) * 280;
          const sy = cy + (star.y / star.z) * 280;
          const px = cx + (star.x / star.pz) * 280;
          const py = cy + (star.y / star.pz) * 280;

          const size = Math.max(0.8, (1 - star.z / 920) * 3.2);
          ctx.strokeStyle = star.z < 300 ? '#ffffff' : palette.bright;
          ctx.lineWidth = size;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        }

        // Subtle central warp pulse ring
        ctx.strokeStyle = `rgba(${palette.rgb}, ${0.25 + bass * 0.55})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 18 + bass * 42, 0, Math.PI * 2);
        ctx.stroke();
      } else if (mode === 'radial') {
        const cx = width / 2;
        const cy = height / 2;
        const innerR = Math.min(width, height) * 0.23;
        const spokes = 64;

        ctx.save();
        ctx.shadowColor = palette.primary;
        ctx.shadowBlur = 10;

        for (let i = 0; i < spokes; i++) {
          const angle = (i / spokes) * Math.PI * 2 - Math.PI / 2 + phase * 0.2;
          const fIdx = Math.floor((i / spokes) * 200);
          const mag =
            hasFreq && isPlaying
              ? freqData[fIdx] / 255
              : 0.08 + 0.05 * Math.sin(phase * 2 + i * 0.3);
          const len = 8 + mag * (Math.min(width, height) * 0.24);
          const x1 = cx + Math.cos(angle) * innerR;
          const y1 = cy + Math.sin(angle) * innerR;
          const x2 = cx + Math.cos(angle) * (innerR + len);
          const y2 = cy + Math.sin(angle) * (innerR + len);

          ctx.strokeStyle = mag > 0.65 ? '#ffffff' : palette.primary;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }

        // Center Alienhead holographic wireframe
        const headScale = (innerR / 46) * (1 + bass * 0.14);
        ctx.translate(cx, cy);
        ctx.scale(headScale, headScale);
        ctx.strokeStyle = palette.bright;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 22, 32, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Eyes
        ctx.fillStyle = isPlaying ? palette.bright : palette.primary;
        ctx.beginPath();
        ctx.moveTo(-16, 1);
        ctx.bezierCurveTo(-9, 1, -2, 6, -2, 16);
        ctx.bezierCurveTo(-9, 16, -15, 9, -16, 1);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(16, 1);
        ctx.bezierCurveTo(9, 1, 2, 6, 2, 16);
        ctx.bezierCurveTo(9, 16, 15, 9, 16, 1);
        ctx.fill();
        ctx.restore();
      }
    };

    animId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, [engine, isPlaying, mode, palette]);

  return (
    <div
      ref={containerRef}
      className="flex flex-col rounded-xl bg-slate-950/90 border border-slate-800 overflow-hidden"
    >
      {/* Top Visualizer Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-900/75 border-b border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="text-sm font-semibold font-display tracking-wide text-slate-100 whitespace-nowrap">
            Effetti Visivi WMP
          </h2>
          {trackTitle && (
            <span className="hidden sm:inline text-xs text-slate-400 truncate max-w-[200px]">
              · {trackTitle}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-lg border border-slate-800 overflow-x-auto">
            {VISUALIZER_MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onModeChange(m.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  style={
                    active
                      ? { boxShadow: `inset 0 -2px 0 ${palette.primary}` }
                      : undefined
                  }
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-colors cursor-pointer shrink-0"
            title={isFullscreen ? 'Esci da schermo intero' : 'Schermo intero'}
            aria-label={isFullscreen ? 'Esci da schermo intero' : 'Schermo intero'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Canvas Stage */}
      <div className={`relative w-full ${isFullscreen ? 'flex-1 h-full' : 'h-[240px] sm:h-[260px]'}`}>
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>
    </div>
  );
};
