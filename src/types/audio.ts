export type RepeatMode = 'off' | 'all' | 'one';

export type VisualizerMode =
  | 'bars'
  | 'scope'
  | 'alchemy'
  | 'starfield'
  | 'radial';

export type SkinColorTheme = 'cyan' | 'emerald' | 'amber' | 'crimson';

export interface ThemePalette {
  id: SkinColorTheme;
  label: string;
  primary: string;
  bright: string;
  glow: string;
  dim: string;
  rgb: string;
}

export const SKIN_THEMES: Record<SkinColorTheme, ThemePalette> = {
  cyan: {
    id: 'cyan',
    label: 'Ice Cyan (WMP Classic)',
    primary: '#1ea7ff',
    bright: '#7dd3fc',
    glow: 'rgba(30, 167, 255, 0.75)',
    dim: '#0c4a6e',
    rgb: '30, 167, 255',
  },
  emerald: {
    id: 'emerald',
    label: 'Xenomorph Green',
    primary: '#10b981',
    bright: '#6ee7b7',
    glow: 'rgba(16, 185, 129, 0.75)',
    dim: '#064e3b',
    rgb: '16, 185, 129',
  },
  amber: {
    id: 'amber',
    label: 'Solar Amber',
    primary: '#f59e0b',
    bright: '#fcd34d',
    glow: 'rgba(245, 158, 11, 0.75)',
    dim: '#78350f',
    rgb: '245, 158, 11',
  },
  crimson: {
    id: 'crimson',
    label: 'Crimson Core',
    primary: '#f43f5e',
    bright: '#fda4af',
    glow: 'rgba(244, 63, 94, 0.75)',
    dim: '#881337',
    rgb: '244, 63, 94',
  },
};

export interface AudioTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  url: string;
  isDemo?: boolean;
  demoSeed?: number;
  format: string;
  bpm?: number;
}

export interface EqBand {
  frequency: number;
  label: string;
  gain: number; // -12 to +12 dB
}

export interface EqPreset {
  id: string;
  name: string;
  bands: number[]; // 10 values in dB (-12..12)
  preamp?: number;
}

export const EQ_FREQUENCIES: { frequency: number; label: string }[] = [
  { frequency: 32, label: '32' },
  { frequency: 64, label: '64' },
  { frequency: 125, label: '125' },
  { frequency: 250, label: '250' },
  { frequency: 500, label: '500' },
  { frequency: 1000, label: '1K' },
  { frequency: 2000, label: '2K' },
  { frequency: 4000, label: '4K' },
  { frequency: 8000, label: '8K' },
  { frequency: 16000, label: '16K' },
];

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: 'Flat', bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], preamp: 0 },
  { id: 'alien', name: 'Alien Deep', bands: [6, 5, 2, -1, -2, 1, 3, 5, 6, 4], preamp: 0 },
  { id: 'techno', name: 'Techno', bands: [5, 4, 1, -2, -1, 1, 3, 4, 5, 5], preamp: 0 },
  { id: 'rock', name: 'Rock', bands: [4, 3, 2, 0, -1, -1, 1, 3, 4, 4], preamp: 0 },
  { id: 'electronic', name: 'Electronic', bands: [4, 4, 1, 0, -2, 2, 1, 2, 4, 5], preamp: 0 },
  { id: 'bass', name: 'Bass Boost', bands: [8, 7, 5, 2, 0, 0, 0, 0, 0, 0], preamp: -1 },
  { id: 'vocal', name: 'Vocal', bands: [-3, -2, -1, 1, 4, 5, 4, 2, 0, -1], preamp: 0 },
  { id: 'classical', name: 'Classical', bands: [4, 3, 2, 1, -1, -1, 0, 2, 3, 4], preamp: 0 },
];
