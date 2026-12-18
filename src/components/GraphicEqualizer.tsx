import React, { useCallback, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  EQ_FREQUENCIES,
  EQ_PRESETS,
  SKIN_THEMES,
  SkinColorTheme,
} from '../types/audio';

interface GraphicEqualizerProps {
  eqEnabled: boolean;
  onToggleEqEnabled: () => void;
  bands: number[];
  onBandChange: (index: number, gainDb: number) => void;
  preamp: number;
  onPreampChange: (db: number) => void;
  activePresetId: string;
  onSelectPreset: (presetId: string) => void;
  onResetFlat: () => void;
  bassBoost: boolean;
  onToggleBassBoost: () => void;
  spatializer: boolean;
  onToggleSpatializer: () => void;
  theme: SkinColorTheme;
}

interface VerticalLedSliderProps {
  label: string;
  value: number; // -12 to +12
  onChange: (val: number) => void;
  accentColor: string;
  brightColor: string;
  rgb: string;
  disabled?: boolean;
  isPreamp?: boolean;
}

const VerticalLedSlider: React.FC<VerticalLedSliderProps> = ({
  label,
  value,
  onChange,
  accentColor,
  brightColor,
  rgb,
  disabled,
  isPreamp,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const updateFromPointer = useCallback(
    (clientY: number) => {
      if (!trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      if (rect.height <= 0) return;
      const norm = 1 - (clientY - rect.top) / rect.height; // 0 bottom .. 1 top
      const clamped = Math.max(0, Math.min(1, norm));
      const db = Math.round((clamped * 24 - 12) * 2) / 2; // 0.5 dB step
      onChange(db);
    },
    [onChange]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1) return;
    updateFromPointer(e.clientY);
  };

  const normalized = (value + 12) / 24; // 0..1
  const segments = 15;
  const activeSegs = Math.round(normalized * segments);

  return (
    <div className="flex flex-col items-center gap-1.5 select-none min-w-[34px]">
      <span className="text-[10px] font-mono-tabular text-slate-400 h-4">
        {value > 0 ? `+${value.toFixed(0)}` : value.toFixed(0)}
      </span>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={`Banda ${label}`}
        aria-valuemin={-12}
        aria-valuemax={12}
        aria-valuenow={value}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onDoubleClick={() => onChange(0)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            onChange(Math.min(12, value + 1));
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            onChange(Math.max(-12, value - 1));
          }
        }}
        title={`${label} Hz: ${value > 0 ? '+' : ''}${value} dB (doppio clic per 0 dB)`}
        className={`relative w-7 h-32 rounded-md bg-slate-950 border ${
          isPreamp ? 'border-slate-700' : 'border-slate-800'
        } flex flex-col justify-between p-1.5 cursor-ns-resize transition-opacity ${
          disabled ? 'opacity-45' : 'opacity-100'
        }`}
      >
        {/* Center 0 dB hairline */}
        <div className="pointer-events-none absolute left-0 right-0 top-1/2 h-px bg-slate-700/70" />

        {/* LED ladder */}
        <div className="flex flex-col-reverse justify-between h-full gap-[2px]">
          {Array.from({ length: segments }).map((_, idx) => {
            const lit = idx < activeSegs;
            const isTop = idx >= segments - 2;
            return (
              <div
                key={idx}
                className="w-full h-[5px] rounded-[1px] transition-colors duration-75"
                style={{
                  backgroundColor: lit
                    ? isTop
                      ? '#ffffff'
                      : idx > 9
                        ? brightColor
                        : accentColor
                    : '#0f172a',
                  boxShadow: lit ? `0 0 6px rgba(${rgb}, 0.55)` : 'none',
                }}
              />
            );
          })}
        </div>

        {/* Metallic Thumb Cap */}
        <div
          className="pointer-events-none absolute left-0.5 right-0.5 h-2.5 rounded-sm bg-gradient-to-b from-slate-200 via-slate-400 to-slate-600 border border-slate-900 shadow"
          style={{
            bottom: `calc(${normalized * 100}% - 5px)`,
          }}
        />
      </div>

      <span className="text-[11px] font-mono-tabular font-medium text-slate-300 whitespace-nowrap">
        {label}
      </span>
    </div>
  );
};

export const GraphicEqualizer: React.FC<GraphicEqualizerProps> = ({
  eqEnabled,
  onToggleEqEnabled,
  bands,
  onBandChange,
  preamp,
  onPreampChange,
  activePresetId,
  onSelectPreset,
  onResetFlat,
  bassBoost,
  onToggleBassBoost,
  spatializer,
  onToggleSpatializer,
  theme,
}) => {
  const palette = SKIN_THEMES[theme];

  // Build SVG frequency response curve path
  const curveWidth = 420;
  const curveHeight = 48;
  const points = bands.map((g, i) => {
    const x = (i / (bands.length - 1)) * (curveWidth - 20) + 10;
    const y = ((12 - g) / 24) * (curveHeight - 12) + 6;
    return { x, y };
  });

  const pathD = points.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`;
    const prev = arr[i - 1];
    const midX = (prev.x + pt.x) / 2;
    return `${acc} C ${midX} ${prev.y}, ${midX} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaD = `${pathD} L ${points[points.length - 1].x} ${curveHeight} L ${points[0].x} ${curveHeight} Z`;

  return (
    <div className="rounded-xl bg-slate-950/90 border border-slate-800 overflow-hidden">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-900/75 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold font-display tracking-wide text-slate-100 whitespace-nowrap">
            Equalizzatore Grafico 10 Bande
          </h2>
          <button
            type="button"
            onClick={onToggleEqEnabled}
            className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              eqEnabled
                ? 'bg-slate-800 text-white border-slate-600'
                : 'bg-slate-950 text-slate-500 border-slate-800'
            }`}
            style={eqEnabled ? { borderColor: palette.primary } : undefined}
          >
            {eqEnabled ? 'EQ Attivo' : 'EQ Bypass'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="eq-preset-select" className="sr-only">
            Preset Equalizzatore
          </label>
          <select
            id="eq-preset-select"
            value={activePresetId}
            onChange={(e) => onSelectPreset(e.target.value)}
            className="px-2.5 py-1 text-xs bg-slate-950 border border-slate-800 rounded-md text-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer"
          >
            {EQ_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                Preset: {p.name}
              </option>
            ))}
            {activePresetId === 'custom' && <option value="custom">Preset: Personalizzato</option>}
          </select>

          <button
            type="button"
            onClick={onResetFlat}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-slate-950 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Ripristina tutte le bande a 0 dB"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Live Frequency Response Curve + DSP Toggles */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex-1 h-12 rounded-lg bg-slate-900/60 border border-slate-800/80 overflow-hidden px-2">
            <svg
              viewBox={`0 0 ${curveWidth} ${curveHeight}`}
              preserveAspectRatio="none"
              className="w-full h-full"
              aria-hidden="true"
            >
              <line
                x1="0"
                y1={curveHeight / 2}
                x2={curveWidth}
                y2={curveHeight / 2}
                stroke="#1e293b"
                strokeDasharray="3 3"
              />
              <path
                d={areaD}
                fill={`rgba(${palette.rgb}, ${eqEnabled ? 0.14 : 0.04})`}
              />
              <path
                d={pathD}
                fill="none"
                stroke={eqEnabled ? palette.bright : '#475569'}
                strokeWidth="2"
              />
            </svg>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleBassBoost}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                bassBoost
                  ? 'bg-slate-800 text-white'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
              style={bassBoost ? { borderColor: palette.primary } : undefined}
            >
              TruBass Boost
            </button>
            <button
              type="button"
              onClick={onToggleSpatializer}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                spatializer
                  ? 'bg-slate-800 text-white'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
              style={spatializer ? { borderColor: palette.primary } : undefined}
            >
              Spatializer 3D
            </button>
          </div>
        </div>

        {/* 10-Band LED Faders + Preamp */}
        <div className="flex items-end justify-between gap-2 overflow-x-auto pb-1">
          <div className="pr-3 border-r border-slate-800">
            <VerticalLedSlider
              label="PRE"
              value={preamp}
              onChange={onPreampChange}
              accentColor={palette.primary}
              brightColor={palette.bright}
              rgb={palette.rgb}
              disabled={!eqEnabled}
              isPreamp
            />
          </div>

          <div className="flex flex-1 items-end justify-between gap-1.5 sm:gap-2 pl-1">
            {EQ_FREQUENCIES.map((band, idx) => (
              <VerticalLedSlider
                key={band.frequency}
                label={band.label}
                value={bands[idx]}
                onChange={(val) => onBandChange(idx, val)}
                accentColor={palette.primary}
                brightColor={palette.bright}
                rgb={palette.rgb}
                disabled={!eqEnabled}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
