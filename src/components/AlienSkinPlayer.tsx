import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioTrack,
  RepeatMode,
  SKIN_THEMES,
  SkinColorTheme,
} from '../types/audio';

interface AlienSkinPlayerProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  isPlaying: boolean;
  onPlayPause: () => void;
  onStop: () => void;
  onPrev: () => void;
  onNext: () => void;
  currentTime: number;
  duration: number;
  onSeek: (time: number) => void;
  volume: number;
  onVolumeChange: (vol: number) => void;
  shuffle: boolean;
  onToggleShuffle: () => void;
  repeatMode: RepeatMode;
  onCycleRepeat: () => void;
  currentTrack: AudioTrack | null;
  trackIndex: number;
  totalTracks: number;
  bassEnergy: number;
  miniSpectrum: number[]; // 6 normalized bars 0..1
  showEq: boolean;
  onToggleEq: () => void;
  showPlaylist: boolean;
  onTogglePlaylist: () => void;
  showVisualizer: boolean;
  onToggleVisualizer: () => void;
  onOpenFiles: () => void;
  theme: SkinColorTheme;
  onMinimizeWindow?: () => void;
  onCloseWindow?: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const AlienSkinPlayer: React.FC<AlienSkinPlayerProps> = ({
  isOpen,
  onToggleOpen,
  isPlaying,
  onPlayPause,
  onStop,
  onPrev,
  onNext,
  currentTime,
  duration,
  onSeek,
  volume,
  onVolumeChange,
  shuffle,
  onToggleShuffle,
  repeatMode,
  onCycleRepeat,
  currentTrack,
  trackIndex,
  totalTracks,
  bassEnergy,
  miniSpectrum,
  showEq,
  onToggleEq,
  showPlaylist,
  onTogglePlaylist,
  showVisualizer,
  onToggleVisualizer,
  onOpenFiles,
  theme,
  onMinimizeWindow,
  onCloseWindow,
}) => {
  const palette = SKIN_THEMES[theme];
  const [showRemaining, setShowRemaining] = useState(false);
  const [isDraggingVol, setIsDraggingVol] = useState(false);
  const [isDraggingJog, setIsDraggingJog] = useState(false);
  const [jogAngleOffset, setJogAngleOffset] = useState(0);

  const volArcRef = useRef<SVGGElement | null>(null);
  const jogStartRef = useRef<{ x: number; y: number; startTime: number } | null>(null);

  // Subtle eye pulse driven by real bass FFT
  const eyeScale = 1 + bassEnergy * 0.12;
  const eyeGlowOpacity = 0.45 + bassEnergy * 0.55;

  // Volume drag math along the vertical curved VOL arc (y from 236 top to 342 bottom)
  const updateVolFromClientY = useCallback(
    (clientY: number) => {
      if (!volArcRef.current) return;
      const rect = volArcRef.current.getBoundingClientRect();
      if (rect.height <= 0) return;
      // Top of arc = 1.0, bottom = 0.0
      const rel = 1 - (clientY - rect.top) / rect.height;
      onVolumeChange(Math.max(0, Math.min(1, rel)));
    },
    [onVolumeChange]
  );

  useEffect(() => {
    if (!isDraggingVol) return;
    const handleMove = (e: PointerEvent) => {
      updateVolFromClientY(e.clientY);
    };
    const handleUp = () => setIsDraggingVol(false);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [isDraggingVol, updateVolFromClientY]);

  useEffect(() => {
    if (!isDraggingJog) return;
    const handleMove = (e: PointerEvent) => {
      if (!jogStartRef.current || !duration) return;
      const dx = e.clientX - jogStartRef.current.x;
      const dy = jogStartRef.current.y - e.clientY;
      const deltaPx = dx + dy * 0.7;
      setJogAngleOffset(deltaPx * 0.4);
      const nextTime = Math.max(
        0,
        Math.min(duration, jogStartRef.current.startTime + (deltaPx / 160) * duration)
      );
      onSeek(nextTime);
    };
    const handleUp = () => {
      setIsDraggingJog(false);
      jogStartRef.current = null;
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [isDraggingJog, duration, onSeek]);

  const volSegments = 14;
  const activeVolSegments = Math.round(volume * volSegments);

  // Ribbed jog drum phase offset
  const ribShift = ((currentTime * 18 + jogAngleOffset) % 10 + 10) % 10;

  const progressRatio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
  const displayClock = showRemaining
    ? `-${formatTime(Math.max(0, duration - currentTime))}`
    : formatTime(currentTime);

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      {/* Ambient under-chassis glow matching classic WMP cyan aura */}
      <div
        className="pointer-events-none absolute inset-6 rounded-full blur-3xl transition-opacity duration-300"
        style={{
          background: `radial-gradient(circle at 52% 50%, rgba(${palette.rgb}, ${isPlaying ? 0.22 + bassEnergy * 0.22 : 0.1}), transparent 72%)`,
        }}
      />

      <svg
        viewBox="0 0 460 560"
        className="relative z-10 w-[340px] sm:w-[410px] lg:w-[435px] h-auto drop-shadow-[0_24px_45px_rgba(0,0,0,0.85)] overflow-visible"
        role="region"
        aria-label="AlienMorph Media Player"
      >
        <defs>
          {/* Brushed Chrome / Liquid Silver Gradients */}
          <linearGradient id="chromeMain" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="18%" stopColor="#cbd5e1" />
            <stop offset="42%" stopColor="#64748b" />
            <stop offset="56%" stopColor="#e2e8f0" />
            <stop offset="82%" stopColor="#475569" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>

          <linearGradient id="chromeVertical" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f1f5f9" />
            <stop offset="22%" stopColor="#94a3b8" />
            <stop offset="50%" stopColor="#e2e8f0" />
            <stop offset="78%" stopColor="#475569" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>

          <linearGradient id="chromeDark" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="45%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#1e293b" />
          </linearGradient>

          <linearGradient id="bayObsidian" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#020617" />
            <stop offset="60%" stopColor="#0b1120" />
            <stop offset="100%" stopColor="#172033" />
          </linearGradient>

          <radialGradient id="alienCore" cx="45%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="45%" stopColor="#050810" />
            <stop offset="100%" stopColor="#000000" />
          </radialGradient>

          <linearGradient id="ledGlowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={palette.dim} />
            <stop offset="45%" stopColor={palette.primary} />
            <stop offset="85%" stopColor={palette.bright} />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>

          <linearGradient id="antennaGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#475569" />
            <stop offset="35%" stopColor="#f8fafc" />
            <stop offset="70%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#1e293b" />
          </linearGradient>

          <filter id="cyanBloom" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#000000" floodOpacity="0.65" />
          </filter>
        </defs>

        {/* ============================================================
            1. RIGHT REAR ANTENNA & CHROME HORN WINGS (Fixed Frame)
           ============================================================ */}
        <g className="electron-drag">
          {/* Upper rear chrome fang / horn */}
          <path
            d="M 285 95 C 350 112, 395 170, 412 248 L 388 248 C 378 205, 345 162, 290 155 Z"
            fill="url(#chromeMain)"
            stroke="#1e293b"
            strokeWidth="1.5"
            filter="url(#softShadow)"
          />
          {/* Upper horn cyan edge light pipe */}
          <path
            d="M 384 195 C 398 214, 404 231, 409 248 L 392 248 C 388 232, 381 215, 370 201 Z"
            fill={palette.primary}
            filter="url(#cyanBloom)"
            opacity="0.9"
          />

          {/* Lower rear chrome fang / horn */}
          <path
            d="M 285 465 C 350 448, 395 390, 412 312 L 388 312 C 378 355, 345 398, 290 405 Z"
            fill="url(#chromeMain)"
            stroke="#1e293b"
            strokeWidth="1.5"
            filter="url(#softShadow)"
          />
          {/* Lower horn cyan edge light pipe */}
          <path
            d="M 384 365 C 398 346, 404 329, 409 312 L 392 312 C 388 328, 381 345, 370 359 Z"
            fill={palette.primary}
            filter="url(#cyanBloom)"
            opacity="0.9"
          />

          {/* Tall Sculpted Alienware Antenna */}
          <g transform="translate(342, 32)">
            {/* Antenna shadow base */}
            <path
              d="M 8 275 L 28 275 L 24 140 L 14 0 L 9 0 L 4 140 Z"
              fill="url(#antennaGrad)"
              stroke="#0f172a"
              strokeWidth="1.2"
            />
            {/* Black ribbed antenna mid-collar */}
            <path
              d="M 5 110 L 22 110 L 24 185 L 4 185 Z"
              fill="#0f172a"
              stroke="#334155"
              strokeWidth="0.8"
            />
            {/* Antenna base bracket */}
            <rect
              x="2"
              y="222"
              width="28"
              height="52"
              rx="4"
              fill="url(#chromeVertical)"
              stroke="#1e293b"
              strokeWidth="1"
            />
            {/* Antenna signal tip */}
            <circle
              cx="11.5"
              cy="4"
              r={isPlaying ? 3.5 + bassEnergy * 2.2 : 2.5}
              fill={palette.bright}
              filter="url(#cyanBloom)"
              opacity={isPlaying ? 0.65 + bassEnergy * 0.35 : 0.35}
            />
          </g>
        </g>

        {/* ============================================================
            2. INNER OBSIDIAN COCKPIT (Revealed when isOpen === true)
           ============================================================ */}
        <g
          style={{
            opacity: isOpen ? 1 : 0,
            transform: isOpen ? 'translateX(0px) scale(1)' : 'translateX(55px) scale(0.92)',
            transformOrigin: '240px 280px',
            transition: 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 340ms ease',
            pointerEvents: isOpen ? 'auto' : 'none',
          }}
        >
          {/* Main Inner Dark Shell Chassis */}
          <path
            d="M 105 92 L 265 92 L 272 468 L 105 468 C 72 405, 68 155, 105 92 Z"
            fill="url(#bayObsidian)"
            stroke="#334155"
            strokeWidth="1.5"
          />

          {/* Recessed Upper Control Bay (Repeat, Shuffle, EQ/Effects, Playlist) */}
          <g className="electron-no-drag">
            <path
              d="M 96 155 L 228 155 L 235 215 L 105 215 Z"
              fill="#030712"
              stroke="#1e293b"
              strokeWidth="1.2"
            />
            {/* 4 Geometric Backlit Cyan Buttons */}
            {/* Btn 1: Repeat */}
            <g
              role="button"
              tabIndex={isOpen ? 0 : -1}
              aria-label={`Ripeti: ${repeatMode}`}
              onClick={onCycleRepeat}
              onKeyDown={(e) => e.key === 'Enter' && onCycleRepeat()}
              className="cursor-pointer group"
            >
              <title>{`Ripeti (${repeatMode === 'off' ? 'Spento' : repeatMode === 'all' ? 'Tutti' : 'Singolo'})`}</title>
              <polygon
                points="103,166 132,166 136,204 107,204"
                fill={repeatMode !== 'off' ? `rgba(${palette.rgb}, 0.22)` : '#0b1324'}
                stroke={repeatMode !== 'off' ? palette.bright : palette.dim}
                strokeWidth="1.5"
                className="transition-colors duration-150"
              />
              {/* Loop arrows icon */}
              <path
                d="M 111 180 H 126 L 122 176 M 127 190 H 112 L 116 194"
                fill="none"
                stroke={repeatMode !== 'off' ? palette.bright : palette.primary}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter={repeatMode !== 'off' ? 'url(#cyanBloom)' : undefined}
              />
              {repeatMode === 'one' && (
                <text
                  x="119"
                  y="188"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="8"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  1
                </text>
              )}
            </g>

            {/* Btn 2: Shuffle */}
            <g
              role="button"
              tabIndex={isOpen ? 0 : -1}
              aria-label={shuffle ? 'Casuale attivo' : 'Casuale spento'}
              onClick={onToggleShuffle}
              onKeyDown={(e) => e.key === 'Enter' && onToggleShuffle()}
              className="cursor-pointer"
            >
              <title>Riproduzione casuale (Shuffle)</title>
              <polygon
                points="138,166 167,166 171,204 142,204"
                fill={shuffle ? `rgba(${palette.rgb}, 0.22)` : '#0b1324'}
                stroke={shuffle ? palette.bright : palette.dim}
                strokeWidth="1.5"
              />
              <path
                d="M 145 178 L 152 178 L 159 192 L 164 192 M 145 192 L 152 192 L 159 178 L 164 178"
                fill="none"
                stroke={shuffle ? palette.bright : palette.primary}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter={shuffle ? 'url(#cyanBloom)' : undefined}
              />
            </g>

            {/* Btn 3: Starburst EQ / Effects Toggle */}
            <g
              role="button"
              tabIndex={isOpen ? 0 : -1}
              aria-label="Mostra o nascondi Equalizzatore Grafico"
              onClick={onToggleEq}
              onKeyDown={(e) => e.key === 'Enter' && onToggleEq()}
              className="cursor-pointer"
            >
              <title>Equalizzatore Grafico 10-Bande</title>
              <polygon
                points="173,166 202,166 206,204 177,204"
                fill={showEq ? `rgba(${palette.rgb}, 0.22)` : '#0b1324'}
                stroke={showEq ? palette.bright : palette.dim}
                strokeWidth="1.5"
              />
              {/* Classic WMP Starburst Icon */}
              <g
                transform="translate(189.5, 185)"
                stroke={showEq ? palette.bright : palette.primary}
                strokeWidth="1.8"
                strokeLinecap="round"
                filter={showEq ? 'url(#cyanBloom)' : undefined}
              >
                <line x1="-8" y1="0" x2="8" y2="0" />
                <line x1="0" y1="-8" x2="0" y2="8" />
                <line x1="-5.5" y1="-5.5" x2="5.5" y2="5.5" />
                <line x1="-5.5" y1="5.5" x2="5.5" y2="-5.5" />
                <circle cx="0" cy="0" r="2.5" fill={showEq ? '#ffffff' : palette.bright} />
              </g>
            </g>

            {/* Btn 4: Playlist / Open Files */}
            <g
              role="button"
              tabIndex={isOpen ? 0 : -1}
              aria-label="Mostra Playlist o apri file audio"
              onClick={onTogglePlaylist}
              onKeyDown={(e) => e.key === 'Enter' && onTogglePlaylist()}
              className="cursor-pointer"
            >
              <title>Playlist e brani locali</title>
              <polygon
                points="208,166 229,166 232,204 211,204"
                fill={showPlaylist ? `rgba(${palette.rgb}, 0.22)` : '#0b1324'}
                stroke={showPlaylist ? palette.bright : palette.dim}
                strokeWidth="1.5"
              />
              <g
                stroke={showPlaylist ? palette.bright : palette.primary}
                strokeWidth="1.8"
                strokeLinecap="round"
              >
                <line x1="215" y1="178" x2="226" y2="178" />
                <line x1="215" y1="185" x2="226" y2="185" />
                <line x1="215" y1="192" x2="226" y2="192" />
              </g>
            </g>
          </g>

          {/* ============================================================
              MIDDLE SECTION: CURVED VOL LED ARC + RIBBED SEEK JOG DRUM
             ============================================================ */}
          <g className="electron-no-drag">
            {/* Curved Chrome VOL Housing */}
            <path
              d="M 76 218 C 56 262, 56 318, 76 362 L 122 350 C 108 312, 108 268, 122 230 Z"
              fill="url(#chromeVertical)"
              stroke="#1e293b"
              strokeWidth="1.4"
              filter="url(#softShadow)"
            />

            {/* VOL Label plate */}
            <text
              x="92"
              y="228"
              textAnchor="middle"
              fill="#0f172a"
              fontSize="8.5"
              fontWeight="800"
              fontFamily="Chakra Petch, sans-serif"
              letterSpacing="0.8"
            >
              VOL
            </text>

            {/* Interactive 14-segment curved LED meter */}
            <g
              ref={volArcRef}
              className="cursor-ns-resize"
              onPointerDown={(e) => {
                e.stopPropagation();
                setIsDraggingVol(true);
                updateVolFromClientY(e.clientY);
              }}
              onWheel={(e) => {
                e.preventDefault();
                onVolumeChange(Math.max(0, Math.min(1, volume + (e.deltaY < 0 ? 0.06 : -0.06))));
              }}
              role="slider"
              aria-label="Volume"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(volume * 100)}
              tabIndex={isOpen ? 0 : -1}
            >
              <title>{`Volume: ${Math.round(volume * 100)}% (trascina o usa la rotellina)`}</title>
              {/* Hit area */}
              <rect x="65" y="232" width="44" height="114" fill="transparent" />
              {Array.from({ length: volSegments }).map((_, idx) => {
                // Bottom to top index (0 = bottom, 13 = top)
                const fromBottom = volSegments - 1 - idx;
                const isLit = fromBottom < activeVolSegments;
                const y = 236 + idx * 7.6;
                // Curve outward near center
                const norm = (idx / (volSegments - 1)) * 2 - 1; // -1..1
                const curveOffset = (1 - norm * norm) * 7;
                const x = 86 - curveOffset;
                return (
                  <rect
                    key={idx}
                    x={x}
                    y={y}
                    width="18"
                    height="4.8"
                    rx="1.2"
                    fill={isLit ? palette.bright : '#0f172a'}
                    stroke={isLit ? palette.primary : '#334155'}
                    strokeWidth="0.6"
                    filter={isLit ? 'url(#cyanBloom)' : undefined}
                    opacity={isLit ? 0.95 : 0.75}
                  />
                );
              })}
            </g>

            {/* RIBBED METALLIC SEEK / JOG DRUM */}
            <g
              className="cursor-ew-resize"
              onPointerDown={(e) => {
                e.stopPropagation();
                setIsDraggingJog(true);
                jogStartRef.current = {
                  x: e.clientX,
                  y: e.clientY,
                  startTime: currentTime,
                };
              }}
              role="slider"
              aria-label="Posizione brano (Jog Wheel)"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration || 100)}
              aria-valuenow={Math.round(currentTime)}
              tabIndex={isOpen ? 0 : -1}
            >
              <title>Trascina la ghiera per avanzare o riavvolgere il brano</title>
              {/* Drum shadow cavity */}
              <rect
                x="118"
                y="246"
                width="98"
                height="86"
                rx="10"
                fill="#020617"
                stroke="#334155"
                strokeWidth="1.2"
              />
              {/* Metallic cylinder background */}
              <linearGradient id="jogCyl" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#0f172a" />
                <stop offset="28%" stopColor="#475569" />
                <stop offset="50%" stopColor="#94a3b8" />
                <stop offset="72%" stopColor="#334155" />
                <stop offset="100%" stopColor="#090d16" />
              </linearGradient>
              <rect x="122" y="250" width="90" height="78" rx="6" fill="url(#jogCyl)" />

              {/* Animated horizontal/curved ribs */}
              <clipPath id="jogClip">
                <rect x="122" y="250" width="90" height="78" rx="6" />
              </clipPath>
              <g clipPath="url(#jogClip)">
                {Array.from({ length: 10 }).map((_, i) => {
                  const yPos = 248 + ((i * 9 + ribShift) % 90) - 6;
                  return (
                    <g key={i}>
                      <line
                        x1="122"
                        y1={yPos}
                        x2="212"
                        y2={yPos}
                        stroke="#020617"
                        strokeWidth="2.8"
                        opacity="0.82"
                      />
                      <line
                        x1="122"
                        y1={yPos + 2}
                        x2="212"
                        y2={yPos + 2}
                        stroke="#cbd5e1"
                        strokeWidth="0.9"
                        opacity="0.35"
                      />
                    </g>
                  );
                })}
                {/* Subtle progress indicator LED needle across the drum */}
                <rect
                  x={124 + progressRatio * 82}
                  y="251"
                  width="3"
                  height="76"
                  fill={palette.bright}
                  filter="url(#cyanBloom)"
                  opacity={isDraggingJog ? 1 : 0.78}
                />
              </g>
            </g>
          </g>

          {/* ============================================================
              LOWER CONTROL BAY (Stop, Prev, Next + Giant Circular Play)
             ============================================================ */}
          <g className="electron-no-drag">
            <path
              d="M 105 352 L 235 352 L 222 448 L 88 432 Z"
              fill="#030712"
              stroke="#1e293b"
              strokeWidth="1.2"
            />

            {/* Stop */}
            <g
              role="button"
              tabIndex={isOpen ? 0 : -1}
              aria-label="Stop"
              onClick={onStop}
              onKeyDown={(e) => e.key === 'Enter' && onStop()}
              className="cursor-pointer"
            >
              <title>Stop</title>
              <polygon
                points="108,358 142,358 139,388 104,388"
                fill="#0b1324"
                stroke={palette.dim}
                strokeWidth="1.4"
              />
              <rect
                x="118"
                y="367"
                width="11"
                height="11"
                rx="1.5"
                fill={palette.primary}
                filter="url(#cyanBloom)"
              />
            </g>

            {/* Previous */}
            <g
              role="button"
              tabIndex={isOpen ? 0 : -1}
              aria-label="Brano precedente"
              onClick={onPrev}
              onKeyDown={(e) => e.key === 'Enter' && onPrev()}
              className="cursor-pointer"
            >
              <title>Brano precedente</title>
              <polygon
                points="146,358 180,358 177,388 143,388"
                fill="#0b1324"
                stroke={palette.dim}
                strokeWidth="1.4"
              />
              <g fill={palette.primary} filter="url(#cyanBloom)">
                <rect x="152" y="367" width="2.2" height="11" />
                <polygon points="163,367 155,372.5 163,378" />
                <polygon points="171,367 163,372.5 171,378" />
              </g>
            </g>

            {/* Next */}
            <g
              role="button"
              tabIndex={isOpen ? 0 : -1}
              aria-label="Brano successivo"
              onClick={onNext}
              onKeyDown={(e) => e.key === 'Enter' && onNext()}
              className="cursor-pointer"
            >
              <title>Brano successivo</title>
              <polygon
                points="184,358 218,358 215,388 181,388"
                fill="#0b1324"
                stroke={palette.dim}
                strokeWidth="1.4"
              />
              <g fill={palette.primary} filter="url(#cyanBloom)">
                <polygon points="191,367 199,372.5 191,378" />
                <polygon points="199,367 207,372.5 199,378" />
                <rect x="208" y="367" width="2.2" height="11" />
              </g>
            </g>

            {/* Giant Glowing Circular Play / Pause Button */}
            <g
              role="button"
              tabIndex={isOpen ? 0 : -1}
              aria-label={isPlaying ? 'Pausa' : 'Riproduci'}
              onClick={onPlayPause}
              onKeyDown={(e) => e.key === 'Enter' && onPlayPause()}
              className="cursor-pointer"
            >
              <title>{isPlaying ? 'Pausa' : 'Play'}</title>
              <circle
                cx="140"
                cy="418"
                r="26"
                fill="#020617"
                stroke={palette.primary}
                strokeWidth="3.2"
                filter="url(#cyanBloom)"
              />
              <circle
                cx="140"
                cy="418"
                r="21"
                fill={`rgba(${palette.rgb}, ${isPlaying ? 0.22 : 0.08})`}
                stroke={palette.bright}
                strokeWidth="1"
                opacity="0.7"
              />
              {isPlaying ? (
                <g fill={palette.bright} filter="url(#cyanBloom)">
                  <rect x="131" y="407" width="6" height="22" rx="1.5" />
                  <rect x="143" y="407" width="6" height="22" rx="1.5" />
                </g>
              ) : (
                <polygon
                  points="133,406 154,418 133,430"
                  fill={palette.bright}
                  filter="url(#cyanBloom)"
                />
              )}
            </g>
          </g>

          {/* ============================================================
              POPPED-OUT UPPER-LEFT LCD MODULE (00:00 + Mini Spectrum)
             ============================================================ */}
          <g
            className="electron-no-drag cursor-pointer"
            onClick={() => setShowRemaining((prev) => !prev)}
            role="button"
            tabIndex={isOpen ? 0 : -1}
            aria-label="Cambia visualizzazione tempo trascorso o rimanente"
            style={{
              transform: isOpen ? 'translate(0px, 0px)' : 'translate(45px, 12px)',
              transition: 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <title>Clicca per alternare Tempo Trascorso / Rimanente</title>
            {/* Outer beveled dark bezel */}
            <polygon
              points="18,136 138,136 148,196 10,196"
              fill="#0f172a"
              stroke="url(#chromeMain)"
              strokeWidth="2.5"
              filter="url(#softShadow)"
            />
            {/* Inner obsidian LCD glass */}
            <polygon
              points="23,141 133,141 141,191 17,191"
              fill="#020617"
              stroke={palette.dim}
              strokeWidth="1"
            />
            {/* Mini status icon + track counter + live micro bars */}
            <rect
              x="29"
              y="146"
              width="20"
              height="16"
              rx="2"
              fill="none"
              stroke={palette.primary}
              strokeWidth="1.2"
            />
            {miniSpectrum.slice(0, 4).map((val, i) => (
              <rect
                key={i}
                x={32 + i * 4}
                y={159 - Math.max(2, val * 10)}
                width="2.6"
                height={Math.max(2, val * 10)}
                fill={palette.bright}
              />
            ))}
            <text
              x="56"
              y="158"
              fill={palette.primary}
              fontSize="9"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              {`${String(trackIndex + 1).padStart(2, '0')}/${String(Math.max(1, totalTracks)).padStart(2, '0')}`}
            </text>
            <text
              x="128"
              y="158"
              textAnchor="end"
              fill={palette.bright}
              fontSize="8"
              fontWeight="600"
              fontFamily="Chakra Petch, sans-serif"
            >
              {isPlaying ? 'PLAY' : 'READY'}
            </text>

            {/* Bold 00:00 Digital Clock */}
            <text
              x="79"
              y="184"
              textAnchor="middle"
              fill={palette.bright}
              fontSize="21"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
              letterSpacing="1.5"
              filter="url(#cyanBloom)"
            >
              {displayClock}
            </text>
          </g>
        </g>

        {/* ============================================================
            3. MORPHING OUTER CHROME SHELL PLATES (Slide Open/Closed)
           ============================================================ */}
        {/* Upper Chrome Cowl */}
        <g
          className="electron-drag"
          style={{
            transform: isOpen ? 'translate(-22px, -48px) rotate(-8deg)' : 'translate(0px, 0px) rotate(0deg)',
            transformOrigin: '260px 180px',
            transition: 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <path
            d="M 275 56 C 175 54, 92 122, 82 222 L 222 222 C 232 182, 260 155, 295 152 L 325 112 C 310 78, 295 60, 275 56 Z"
            fill="url(#chromeMain)"
            stroke="#1e293b"
            strokeWidth="1.6"
            filter="url(#softShadow)"
          />
          {/* Segmented Armor Ribs + Glowing Cyan Light Pipes */}
          <path
            d="M 116 142 C 145 128, 178 122, 212 124"
            fill="none"
            stroke="#0f172a"
            strokeWidth="4"
          />
          <path
            d="M 122 140 C 144 130, 165 126, 186 125"
            fill="none"
            stroke={palette.primary}
            strokeWidth="5.5"
            strokeLinecap="round"
            filter="url(#cyanBloom)"
          />
          <path
            d="M 96 184 C 132 174, 175 170, 218 172"
            fill="none"
            stroke="#0f172a"
            strokeWidth="4"
          />
          <path
            d="M 102 182 C 128 176, 152 173, 176 172"
            fill="none"
            stroke={palette.primary}
            strokeWidth="5.5"
            strokeLinecap="round"
            filter="url(#cyanBloom)"
          />
        </g>

        {/* Middle-Left Chrome Door (Slides completely aside in Open mode, closes center in Closed mode) */}
        <g
          className="pointer-events-none"
          style={{
            transform: isOpen ? 'translate(-95px, 0px) scaleX(0.35)' : 'translate(0px, 0px) scaleX(1)',
            opacity: isOpen ? 0 : 1,
            transformOrigin: '100px 280px',
            transition: 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease',
          }}
        >
          <path
            d="M 80 218 C 72 260, 72 300, 80 342 L 222 342 C 214 300, 214 260, 222 218 Z"
            fill="url(#chromeVertical)"
            stroke="#1e293b"
            strokeWidth="1.6"
          />
          <rect
            x="84"
            y="258"
            width="42"
            height="7"
            rx="2"
            fill={palette.primary}
            filter="url(#cyanBloom)"
          />
          <rect
            x="84"
            y="295"
            width="42"
            height="7"
            rx="2"
            fill={palette.primary}
            filter="url(#cyanBloom)"
          />
          <line x1="132" y1="261.5" x2="215" y2="261.5" stroke="#0f172a" strokeWidth="3" />
          <line x1="132" y1="298.5" x2="215" y2="298.5" stroke="#0f172a" strokeWidth="3" />
        </g>

        {/* Lower Chrome Cowl */}
        <g
          className="electron-drag"
          style={{
            transform: isOpen ? 'translate(-22px, 48px) rotate(8deg)' : 'translate(0px, 0px) rotate(0deg)',
            transformOrigin: '260px 380px',
            transition: 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <path
            d="M 275 504 C 175 506, 92 438, 82 338 L 222 338 C 232 378, 260 405, 295 408 L 325 448 C 310 482, 295 500, 275 504 Z"
            fill="url(#chromeMain)"
            stroke="#1e293b"
            strokeWidth="1.6"
            filter="url(#softShadow)"
          />
          {/* Segmented Armor Ribs + Glowing Cyan Light Pipes */}
          <path
            d="M 96 376 C 132 386, 175 390, 218 388"
            fill="none"
            stroke="#0f172a"
            strokeWidth="4"
          />
          <path
            d="M 102 378 C 128 384, 152 387, 176 388"
            fill="none"
            stroke={palette.primary}
            strokeWidth="5.5"
            strokeLinecap="round"
            filter="url(#cyanBloom)"
          />
          <path
            d="M 116 418 C 145 432, 178 438, 212 436"
            fill="none"
            stroke="#0f172a"
            strokeWidth="4"
          />
          <path
            d="M 122 420 C 144 430, 165 434, 186 435"
            fill="none"
            stroke={palette.primary}
            strokeWidth="5.5"
            strokeLinecap="round"
            filter="url(#cyanBloom)"
          />
        </g>

        {/* ============================================================
            4. TOP & BOTTOM CAPSULE WINDOW / DRAWER BUTTONS
           ============================================================ */}
        {/* Top Shoulder Capsule (X | Morph | -) */}
        <g transform="translate(242, 118) rotate(38)" className="electron-no-drag">
          <rect
            x="-42"
            y="-14"
            width="84"
            height="28"
            rx="14"
            fill="#e2e8f0"
            stroke="#0f172a"
            strokeWidth="2"
          />
          {/* X Close / Stop */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Chiudi finestra"
            onClick={() => (onCloseWindow ? onCloseWindow() : onStop())}
            onKeyDown={(e) => e.key === 'Enter' && (onCloseWindow ? onCloseWindow() : onStop())}
            className="cursor-pointer"
          >
            <title>Chiudi (o ferma riproduzione)</title>
            <circle cx="-24" cy="0" r="10" fill="transparent" />
            <path d="M -28 -4 L -20 4 M -20 -4 L -28 4" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
          </g>
          {/* Center cyan status bars / Morph Toggle */}
          <g
            role="button"
            tabIndex={0}
            aria-label={isOpen ? 'Chiudi pannello Alien' : 'Apri pannello Alien'}
            onClick={onToggleOpen}
            onKeyDown={(e) => e.key === 'Enter' && onToggleOpen()}
            className="cursor-pointer"
          >
            <title>{isOpen ? 'Comprimi skin' : 'Espandi skin'}</title>
            <rect x="-8" y="-9" width="16" height="18" rx="3" fill="#0f172a" />
            <rect x="-5" y="-6" width="10" height="3" fill={palette.primary} />
            <rect x="-5" y="-1.5" width="10" height="3" fill={palette.bright} />
            <rect x="-5" y="3" width="10" height="3" fill={palette.primary} />
          </g>
          {/* - Minimize */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Riduci a icona"
            onClick={() => (onMinimizeWindow ? onMinimizeWindow() : onToggleOpen())}
            onKeyDown={(e) =>
              e.key === 'Enter' && (onMinimizeWindow ? onMinimizeWindow() : onToggleOpen())
            }
            className="cursor-pointer"
          >
            <title>Riduci / Comprimi</title>
            <circle cx="24" cy="0" r="10" fill="transparent" />
            <line x1="19" y1="0" x2="29" y2="0" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        </g>

        {/* Bottom Shoulder Capsule (Visualizer | EQ | Open Files) */}
        <g transform="translate(242, 442) rotate(-38)" className="electron-no-drag">
          <rect
            x="-42"
            y="-14"
            width="84"
            height="28"
            rx="14"
            fill="#e2e8f0"
            stroke="#0f172a"
            strokeWidth="2"
          />
          {/* Target / Visualizer Toggle */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Effetti Visivi"
            onClick={onToggleVisualizer}
            onKeyDown={(e) => e.key === 'Enter' && onToggleVisualizer()}
            className="cursor-pointer"
          >
            <title>Attiva/Disattiva Effetti Visivi</title>
            <circle cx="-24" cy="0" r="10" fill="transparent" />
            <circle
              cx="-24"
              cy="0"
              r="6"
              fill="none"
              stroke={showVisualizer ? palette.primary : '#0f172a'}
              strokeWidth="2"
            />
            <circle cx="-24" cy="0" r="2.2" fill={showVisualizer ? palette.primary : '#0f172a'} />
          </g>
          {/* Center cyan bars -> EQ toggle */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Equalizzatore"
            onClick={onToggleEq}
            onKeyDown={(e) => e.key === 'Enter' && onToggleEq()}
            className="cursor-pointer"
          >
            <title>Equalizzatore Grafico</title>
            <rect x="-8" y="-9" width="16" height="18" rx="3" fill="#0f172a" />
            <rect x="-5" y="-6" width="10" height="3" fill={showEq ? palette.bright : palette.dim} />
            <rect x="-5" y="-1.5" width="10" height="3" fill={showEq ? palette.primary : palette.dim} />
            <rect x="-5" y="3" width="10" height="3" fill={showEq ? palette.bright : palette.dim} />
          </g>
          {/* Open Audio File / Eject */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Apri file audio"
            onClick={onOpenFiles}
            onKeyDown={(e) => e.key === 'Enter' && onOpenFiles()}
            className="cursor-pointer"
          >
            <title>Carica file audio dal PC</title>
            <circle cx="24" cy="0" r="10" fill="transparent" />
            <rect x="19" y="-5" width="8" height="8" fill="none" stroke="#0f172a" strokeWidth="1.7" />
            <rect x="22" y="-2" width="8" height="8" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.7" />
          </g>
        </g>

        {/* ============================================================
            5. CENTRAL ALIENHEAD MEDALLION (Click to Morph Open/Closed)
           ============================================================ */}
        <g
          transform="translate(290, 280)"
          className="electron-no-drag cursor-pointer"
          onClick={onToggleOpen}
          role="button"
          tabIndex={0}
          aria-label={isOpen ? 'Comprimi interfaccia Alien' : 'Espandi interfaccia Alien'}
          onKeyDown={(e) => e.key === 'Enter' && onToggleOpen()}
        >
          <title>{isOpen ? 'Clicca la testa Alien per comprimere' : 'Clicca la testa Alien per aprire il lettore'}</title>

          {/* Outer chrome hub ring */}
          <ellipse
            cx="0"
            cy="0"
            rx="68"
            ry="94"
            fill="url(#chromeMain)"
            stroke="#0f172a"
            strokeWidth="2.5"
            filter="url(#softShadow)"
          />
          <ellipse
            cx="-4"
            cy="0"
            rx="56"
            ry="82"
            fill="none"
            stroke="#475569"
            strokeWidth="1.2"
          />

          {/* Horizontal cyan indicator slits on left & right of hub */}
          <rect
            x="-64"
            y="-3"
            width="20"
            height="6"
            rx="2"
            fill={palette.primary}
            filter="url(#cyanBloom)"
          />
          <rect
            x="48"
            y="-3"
            width="16"
            height="6"
            rx="2"
            fill={palette.primary}
            filter="url(#cyanBloom)"
          />

          {/* Top & bottom cyan rim arcs around hub */}
          <path
            d="M -18 -86 A 64 90 0 0 1 32 -74"
            fill="none"
            stroke={palette.primary}
            strokeWidth="3.5"
            strokeLinecap="round"
            filter="url(#cyanBloom)"
          />
          <path
            d="M -18 86 A 64 90 0 0 0 32 74"
            fill="none"
            stroke={palette.primary}
            strokeWidth="3.5"
            strokeLinecap="round"
            filter="url(#cyanBloom)"
          />

          {/* Glossy Black Alienhead Oval */}
          <ellipse
            cx="4"
            cy="0"
            rx="40"
            ry="70"
            fill="url(#alienCore)"
            stroke="#334155"
            strokeWidth="2"
          />
          {/* Subtle glass highlight on forehead */}
          <ellipse
            cx="0"
            cy="-34"
            rx="22"
            ry="18"
            fill="#ffffff"
            opacity="0.06"
          />

          {/* Iconic Alienware Slanted Eyes (Pulse with Audio Bass!) */}
          <g
            style={{
              transform: `scale(${eyeScale})`,
              transformOrigin: '4px 18px',
              transition: 'transform 80ms ease-out',
            }}
          >
            {/* Left Alien Eye */}
            <path
              d="M -29 2 C -15 2, -2 12, -1 30 C -14 31, -26 19, -29 2 Z"
              fill={isPlaying ? palette.bright : '#94a3b8'}
              opacity={isPlaying ? eyeGlowOpacity : 0.85}
              filter={isPlaying ? 'url(#cyanBloom)' : undefined}
            />
            {/* Right Alien Eye */}
            <path
              d="M 37 2 C 23 2, 10 12, 9 30 C 22 31, 34 19, 37 2 Z"
              fill={isPlaying ? palette.bright : '#94a3b8'}
              opacity={isPlaying ? eyeGlowOpacity : 0.85}
              filter={isPlaying ? 'url(#cyanBloom)' : undefined}
            />
          </g>
        </g>
      </svg>

      {/* Subtle Now-Playing Strip directly below the skin */}
      <div className="mt-2 w-full max-w-[390px] px-4 py-2 rounded-lg bg-slate-950/80 border border-slate-800/80 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-slate-100 truncate font-display tracking-wide">
            {currentTrack ? currentTrack.title : 'Nessun brano selezionato'}
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            {currentTrack ? `${currentTrack.artist} · ${currentTrack.format}` : 'Carica MP3, WAV o FLAC'}
          </div>
        </div>
        <div className="text-xs font-mono-tabular text-slate-300 whitespace-nowrap shrink-0">
          {formatTime(currentTime)} / {formatTime(duration)}
        </div>
      </div>
    </div>
  );
};
