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
  miniSpectrum: number[];
  showEq: boolean;
  onToggleEq: () => void;
  showPlaylist: boolean;
  onTogglePlaylist: () => void;
  showVisualizer: boolean;
  onToggleVisualizer: () => void;
  onOpenFiles: () => void;
  theme: SkinColorTheme;
  floatingTransparent?: boolean;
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

const THEME_HUE_FILTER: Record<SkinColorTheme, string> = {
  cyan: 'none',
  emerald: 'hue-rotate(-52deg) saturate(1.15)',
  amber: 'hue-rotate(155deg) saturate(1.3)',
  crimson: 'hue-rotate(128deg) saturate(1.35)',
};

const SHEET_COLS = 9;
const TOTAL_FRAMES = 67;
const CELL_W = 609;
const CELL_H = 570;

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
  showEq,
  onToggleEq,
  showPlaylist,
  onTogglePlaylist,
  showVisualizer,
  onToggleVisualizer,
  onOpenFiles,
  theme,
  floatingTransparent = false,
  onMinimizeWindow,
  onCloseWindow,
}) => {
  const palette = SKIN_THEMES[theme];
  const [showRemaining, setShowRemaining] = useState(false);
  const [isDraggingVol, setIsDraggingVol] = useState(false);
  const [isDraggingJog, setIsDraggingJog] = useState(false);
  const [lastNonZeroVol, setLastNonZeroVol] = useState(0.8);
  const [isSpinningClose, setIsSpinningClose] = useState(false);

  const volArcRef = useRef<SVGGElement | null>(null);
  const jogStartRef = useRef<{ x: number; y: number; startTime: number } | null>(null);
  const spinCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const spriteSheetRef = useRef<HTMLImageElement | null>(null);
  const prevOpenRef = useRef(isOpen);

  // Preload sprite sheet once so closing animation is instantaneous
  useEffect(() => {
    const img = new Image();
    img.src = './assets/skin/alien_spin_sheet.webp';
    spriteSheetRef.current = img;
  }, []);

  // Trigger one-shot 3D spin animation ONLY when transitioning Open -> Closed, then stop cleanly on frame 0
  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = isOpen;

    if (!wasOpen || isOpen) {
      if (isOpen) setIsSpinningClose(false);
      return;
    }

    const sheet = spriteSheetRef.current;
    const canvas = spinCanvasRef.current;
    if (!sheet || !sheet.complete || !canvas) {
      setIsSpinningClose(false);
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setIsSpinningClose(false);
      return;
    }

    setIsSpinningClose(true);
    let rafId = 0;
    let frame = 0;
    let lastTime = performance.now();
    const frameIntervalMs = 24; // ~41 fps smooth 1.6s single spin, then stops!

    const drawFrame = (idx: number) => {
      const col = idx % SHEET_COLS;
      const row = Math.floor(idx / SHEET_COLS);
      ctx.clearRect(0, 0, CELL_W, CELL_H);
      ctx.drawImage(
        sheet,
        col * CELL_W,
        row * CELL_H,
        CELL_W,
        CELL_H,
        0,
        0,
        CELL_W,
        CELL_H
      );
    };

    drawFrame(0);

    const step = (now: number) => {
      if (now - lastTime >= frameIntervalMs) {
        lastTime = now;
        frame += 1;
        if (frame >= TOTAL_FRAMES) {
          drawFrame(0); // Settle cleanly on resting closed frame
          setIsSpinningClose(false);
          return;
        }
        drawFrame(frame);
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen]);

  const updateVolFromClientY = useCallback(
    (clientY: number) => {
      if (!volArcRef.current) return;
      const rect = volArcRef.current.getBoundingClientRect();
      if (rect.height <= 0) return;
      const rel = 1 - (clientY - rect.top) / rect.height;
      const next = Math.max(0, Math.min(1, rel));
      if (next > 0.02) setLastNonZeroVol(next);
      onVolumeChange(next);
    },
    [onVolumeChange]
  );

  useEffect(() => {
    if (!isDraggingVol) return;
    const handleMove = (e: PointerEvent) => updateVolFromClientY(e.clientY);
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
      const nextTime = Math.max(
        0,
        Math.min(duration, jogStartRef.current.startTime + (deltaPx / 140) * duration)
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

  const handleToggleMute = () => {
    if (volume > 0.02) {
      setLastNonZeroVol(volume);
      onVolumeChange(0);
    } else {
      onVolumeChange(lastNonZeroVol || 0.8);
    }
  };

  const volSegments = 14;
  const activeVolSegments = Math.round(volume * volSegments);
  const progressRatio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
  const displayClock = showRemaining
    ? `-${formatTime(Math.max(0, duration - currentTime))}`
    : formatTime(currentTime);

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      {/* Ambient aura (hidden in transparent floating Windows 11 mode to prevent box clipping) */}
      {!floatingTransparent && (
        <div
          className="pointer-events-none absolute inset-6 rounded-full blur-3xl transition-opacity duration-300"
          style={{
            background: `radial-gradient(circle at 52% 50%, rgba(${palette.rgb}, ${isPlaying ? 0.24 + bassEnergy * 0.22 : 0.1}), transparent 72%)`,
          }}
        />
      )}

      {/* Skin Stage matching exact 306 x 446 aspect ratio */}
      <div
        className="relative z-10 w-[330px] sm:w-[375px] aspect-[306/446]"
        role="region"
        aria-label="AlienMorph Media Player"
      >
        {/* ============================================================
            CLOSED STATE: Plays 3D Spin Animation ONCE, then rests cleanly!
           ============================================================ */}
        <div
          className={`absolute inset-0 flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isOpen
              ? 'opacity-0 scale-90 pointer-events-none'
              : 'opacity-100 scale-100 pointer-events-auto'
          }`}
        >
          <div className="relative w-full h-full flex items-center justify-center">
            {/* One-shot 3D spin canvas (hidden once settled) */}
            <canvas
              ref={spinCanvasRef}
              width={CELL_W}
              height={CELL_H}
              className={`w-[106%] max-w-none h-auto object-contain drop-shadow-[0_24px_38px_rgba(0,0,0,0.88)] electron-drag ${
                isSpinningClose ? 'block' : 'hidden'
              }`}
              style={{ filter: THEME_HUE_FILTER[theme] }}
            />

            {/* Crisp static closed Alien pod once spin finishes */}
            <img
              src="./assets/skin/alien_closed_idle.png"
              alt="AlienMorph Skin Chiusa"
              draggable={false}
              className={`w-[106%] max-w-none h-auto object-contain drop-shadow-[0_24px_38px_rgba(0,0,0,0.88)] electron-drag ${
                isSpinningClose ? 'hidden' : 'block'
              }`}
              style={{ filter: THEME_HUE_FILTER[theme] }}
            />

            <button
              type="button"
              onClick={onToggleOpen}
              aria-label="Apri lettore AlienMorph"
              title="Clicca per aprire il lettore AlienMorph"
              className="electron-no-drag absolute inset-[14%] rounded-full cursor-pointer bg-transparent focus-visible:outline-2 focus-visible:outline-sky-400"
            />
          </div>
        </div>

        {/* ============================================================
            OPEN 3D SKIN STATE (Clean Original Artwork + Seamless Hotspots)
           ============================================================ */}
        <div
          className={`absolute inset-0 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isOpen
              ? 'opacity-100 scale-100 pointer-events-auto'
              : 'opacity-0 scale-95 pointer-events-none'
          }`}
        >
          <img
            src="./assets/skin/alien_open.png"
            alt="AlienMorph Player Aperto"
            draggable={false}
            className="w-full h-full object-contain drop-shadow-[0_24px_40px_rgba(0,0,0,0.92)] pointer-events-none"
            style={{ filter: THEME_HUE_FILTER[theme] }}
          />

          <svg
            viewBox="0 0 306 446"
            className="absolute inset-0 w-full h-full overflow-visible"
          >
            <defs>
              <filter id="skinGlow" x="-45%" y="-45%" width="190%" height="190%">
                <feGaussianBlur stdDeviation="2.4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

          {/* Drag handles over metallic shell & wings for effortless Windows 11 desktop dragging */}
            <path
              d="M 75 40 C 120 20, 185 26, 224 70 L 265 180 L 250 340 L 160 415 L 70 400 L 135 340 L 155 110 L 65 92 Z"
              fill="transparent"
              className="electron-drag"
            />

            {/* 1. LIVE DIGITAL CLOCK OVERLAY (Replaces only the 00:00 digits) */}
            <g
              className="electron-no-drag cursor-pointer"
              onClick={() => setShowRemaining((r) => !r)}
              role="button"
              tabIndex={isOpen ? 0 : -1}
              aria-label="Cambia tempo trascorso o rimanente"
            >
              <title>Clicca per alternare Tempo Trascorso / Rimanente</title>
              <polygon
                points="37,140 87,140 90,154 35,154"
                fill="#0b111b"
              />
              <text
                x="62"
                y="151.5"
                textAnchor="middle"
                fill={palette.bright}
                fontSize="12.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                letterSpacing="1"
                filter="url(#skinGlow)"
              >
                {displayClock}
              </text>
            </g>

            {/* 2. UPPER BAY SEAMLESS HOTSPOTS */}
            <g className="electron-no-drag">
              <rect
                x="67"
                y="163"
                width="21"
                height="16"
                fill="transparent"
                className="cursor-pointer"
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label={showPlaylist ? 'Nascondi Playlist' : 'Mostra Playlist'}
                onClick={onTogglePlaylist}
                onKeyDown={(e) => e.key === 'Enter' && onTogglePlaylist()}
              >
                <title>Playlist & Libreria</title>
              </rect>

              <rect
                x="89"
                y="163"
                width="21"
                height="16"
                fill="transparent"
                className="cursor-pointer"
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label={showEq ? 'Nascondi Equalizzatore' : 'Mostra Equalizzatore'}
                onClick={onToggleEq}
                onKeyDown={(e) => e.key === 'Enter' && onToggleEq()}
              >
                <title>Equalizzatore Grafico 10 Bande</title>
              </rect>

              <rect
                x="111"
                y="161"
                width="22"
                height="17"
                fill="transparent"
                className="cursor-pointer"
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label={showVisualizer ? 'Nascondi Effetti Visivi' : 'Mostra Effetti Visivi'}
                onClick={onToggleVisualizer}
                onKeyDown={(e) => e.key === 'Enter' && onToggleVisualizer()}
              >
                <title>Effetti Visivi WMP</title>
              </rect>

              <rect
                x="100"
                y="181"
                width="26"
                height="16"
                fill="transparent"
                className="cursor-pointer"
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label="Carica file audio dal computer"
                onClick={onOpenFiles}
                onKeyDown={(e) => e.key === 'Enter' && onOpenFiles()}
              >
                <title>Apri file audio (MP3, WAV, FLAC, OGG)</title>
              </rect>
            </g>

            {/* 3. CURVED VOL LED ARC */}
            <g
              ref={volArcRef}
              className="electron-no-drag cursor-ns-resize"
              onPointerDown={(e) => {
                e.stopPropagation();
                setIsDraggingVol(true);
                updateVolFromClientY(e.clientY);
              }}
              onWheel={(e) => {
                e.preventDefault();
                onVolumeChange(
                  Math.max(0, Math.min(1, volume + (e.deltaY < 0 ? 0.06 : -0.06)))
                );
              }}
              role="slider"
              aria-label="Volume"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(volume * 100)}
              tabIndex={isOpen ? 0 : -1}
            >
              <title>{`Volume: ${Math.round(volume * 100)}% (trascina o usa la rotellina)`}</title>
              <rect x="70" y="205" width="28" height="72" fill="transparent" />
            </g>

            {/* 4. RIBBED METALLIC JOG / SEEK DRUM */}
            <g
              className="electron-no-drag cursor-ew-resize"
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
              <title>Trascina la ghiera centrale per avanzare o riavvolgere</title>
              <rect x="96" y="206" width="56" height="58" fill="transparent" />
              <rect
                x={98 + progressRatio * 48}
                y="214"
                width="1.8"
                height="42"
                rx="0.9"
                fill={palette.bright}
                filter="url(#skinGlow)"
                opacity={isDraggingJog ? 0.95 : 0.65}
              />
            </g>

            {/* 5. LOWER BAY SEAMLESS TRANSPORT HOTSPOTS */}
            <g className="electron-no-drag">
              <rect
                x="103"
                y="273"
                width="24"
                height="16"
                fill="transparent"
                className="cursor-pointer"
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label={volume <= 0.02 ? 'Riattiva audio' : 'Muto'}
                onClick={handleToggleMute}
                onKeyDown={(e) => e.key === 'Enter' && handleToggleMute()}
              >
                <title>{volume <= 0.02 ? 'Riattiva audio' : 'Disattiva audio (Muto)'}</title>
              </rect>

              <rect
                x="61"
                y="291"
                width="24"
                height="19"
                fill="transparent"
                className="cursor-pointer"
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label="Brano precedente"
                onClick={onPrev}
                onKeyDown={(e) => e.key === 'Enter' && onPrev()}
              >
                <title>Brano precedente</title>
              </rect>

              <rect
                x="87"
                y="291"
                width="23"
                height="19"
                fill="transparent"
                className="cursor-pointer"
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label="Stop"
                onClick={onStop}
                onKeyDown={(e) => e.key === 'Enter' && onStop()}
              >
                <title>Stop</title>
              </rect>

              <rect
                x="112"
                y="291"
                width="25"
                height="19"
                fill="transparent"
                className="cursor-pointer"
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label="Brano successivo"
                onClick={onNext}
                onKeyDown={(e) => e.key === 'Enter' && onNext()}
              >
                <title>Brano successivo</title>
              </rect>

              <g
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label={isPlaying ? 'Pausa' : 'Riproduci'}
                onClick={onPlayPause}
                onKeyDown={(e) => e.key === 'Enter' && onPlayPause()}
                className="cursor-pointer"
              >
                <title>{isPlaying ? 'Pausa' : 'Riproduci'}</title>
                <ellipse cx="82" cy="325" rx="22" ry="16" fill="transparent" />
                {isPlaying && (
                  <g>
                    <ellipse cx="82" cy="325" rx="14" ry="10" fill="#040811" />
                    <g fill={palette.bright} filter="url(#skinGlow)">
                      <rect x="76.5" y="319.5" width="3.8" height="11" rx="0.8" />
                      <rect x="83.5" y="319.5" width="3.8" height="11" rx="0.8" />
                    </g>
                  </g>
                )}
              </g>
            </g>

            {/* 6. TOP & BOTTOM ANGLED SHOULDER PILLS */}
            <g className="electron-no-drag">
              <circle
                cx="151"
                cy="105"
                r="12"
                fill="transparent"
                className="cursor-pointer"
                onClick={() => (onCloseWindow ? onCloseWindow() : onStop())}
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label="Chiudi"
              >
                <title>Chiudi (o ferma riproduzione)</title>
              </circle>
              <circle
                cx="163"
                cy="123"
                r="11"
                fill="transparent"
                className="cursor-pointer"
                onClick={onToggleOpen}
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label="Comprimi skin animata"
              >
                <title>Chiudi guscio Alien</title>
              </circle>
              <circle
                cx="175"
                cy="141"
                r="12"
                fill="transparent"
                className="cursor-pointer"
                onClick={() => (onMinimizeWindow ? onMinimizeWindow() : onToggleOpen())}
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label="Riduci a icona"
              >
                <title>Riduci a icona / Comprimi</title>
              </circle>

              <circle
                cx="149"
                cy="381"
                r="12"
                fill="transparent"
                className="cursor-pointer"
                onClick={onToggleShuffle}
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label="Riproduzione casuale"
              >
                <title>{shuffle ? 'Shuffle attivo' : 'Attiva Shuffle'}</title>
              </circle>
              <circle
                cx="161"
                cy="363"
                r="11"
                fill="transparent"
                className="cursor-pointer"
                onClick={onCycleRepeat}
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label="Modalità ripetizione"
              >
                <title>{`Ripeti: ${repeatMode === 'off' ? 'Spento' : repeatMode === 'all' ? 'Tutti' : 'Singolo'}`}</title>
              </circle>
              <circle
                cx="173"
                cy="345"
                r="12"
                fill="transparent"
                className="cursor-pointer"
                onClick={onToggleVisualizer}
                role="button"
                tabIndex={isOpen ? 0 : -1}
                aria-label="Effetti Visivi"
              >
                <title>Mostra/Nascondi Effetti Visivi</title>
              </circle>
            </g>

            {/* 7. CENTRAL ALIENHEAD MEDALLION */}
            <g
              className="electron-no-drag cursor-pointer"
              onClick={onToggleOpen}
              role="button"
              tabIndex={isOpen ? 0 : -1}
              aria-label="Comprimi guscio Alien"
              onKeyDown={(e) => e.key === 'Enter' && onToggleOpen()}
            >
              <title>Clicca la testa Alien per chiudere</title>
              {isPlaying && (
                <g
                  fill={palette.bright}
                  filter="url(#skinGlow)"
                  opacity={0.28 + bassEnergy * 0.62}
                  style={{ mixBlendMode: 'screen' }}
                >
                  <path d="M 178 240 C 187 240, 194 246, 196 256 C 187 256, 180 248, 178 240 Z" />
                  <path d="M 218 240 C 209 240, 202 246, 200 256 C 209 256, 216 248, 218 240 Z" />
                </g>
              )}
              <ellipse cx="198" cy="233" rx="30" ry="48" fill="transparent" />
            </g>

            {/* 8. ANTENNA SIGNAL TIP GLOW */}
            <circle
              cx="229"
              cy="37"
              r={isPlaying ? 2.2 + bassEnergy * 2.2 : 1.2}
              fill={palette.bright}
              filter="url(#skinGlow)"
              opacity={isPlaying ? 0.55 + bassEnergy * 0.45 : 0.15}
              className="pointer-events-none"
            />
          </svg>
        </div>
      </div>

      {/* Subtle Now-Playing Strip (hidden in transparent Windows 11 floating mode) */}
      {!floatingTransparent && (
        <div className="mt-2 w-full max-w-[385px] px-4 py-2 rounded-lg bg-slate-950/85 border border-slate-800/90 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-100 truncate font-display tracking-wide">
              {currentTrack ? currentTrack.title : 'Nessun brano selezionato'}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {currentTrack
                ? `${currentTrack.artist} · ${currentTrack.format} · Vol ${Math.round(volume * 100)}%`
                : 'Carica MP3, WAV o FLAC'}
            </div>
          </div>
          <div className="text-xs font-mono-tabular text-slate-300 whitespace-nowrap shrink-0">
            {formatTime(currentTime)} / {formatTime(duration)}
          </div>
        </div>
      )}
    </div>
  );
};
