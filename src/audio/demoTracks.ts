import { AudioTrack } from '../types/audio';

interface DemoSpec {
  id: string;
  title: string;
  artist: string;
  album: string;
  bpm: number;
  durationSec: number;
  seed: number;
}

export const DEMO_TRACK_SPECS: DemoSpec[] = [
  {
    id: 'demo-area51',
    title: 'Area 51 Pulse (WMP Mix)',
    artist: 'Alienware Audio Lab',
    album: 'AlienMorph Sessions 2003',
    bpm: 126,
    durationSec: 24,
    seed: 1,
  },
  {
    id: 'demo-reactor',
    title: 'AlienMorph Reactor',
    artist: 'Sector 7G',
    album: 'Invader Telemetry',
    bpm: 132,
    durationSec: 24,
    seed: 2,
  },
  {
    id: 'demo-zerog',
    title: 'Zero-G Telemetry',
    artist: 'Orbital Cortex',
    album: 'Deep Space Ambient',
    bpm: 98,
    durationSec: 24,
    seed: 3,
  },
  {
    id: 'demo-overdrive',
    title: 'Xenomorph Overdrive',
    artist: 'Binary Hive',
    album: 'Cybernetic Core',
    bpm: 138,
    durationSec: 24,
    seed: 4,
  },
];

const wavCache = new Map<string, string>();

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

/**
 * Generates a rich stereo 16-bit PCM WAV Blob URL deterministically in memory
 * so built-in tracks work seamlessly offline in Web & Electron with real FFT data.
 */
export function generateDemoWavUrl(spec: DemoSpec): string {
  const cached = wavCache.get(spec.id);
  if (cached) return cached;

  const sampleRate = 22050; // Crisp, compact, fast generation (~1 MB per 24s stereo track)
  const numChannels = 2;
  const totalSamples = Math.floor(sampleRate * spec.durationSec);
  const dataSize = totalSamples * numChannels * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // RIFF Header
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const beatDur = 60 / spec.bpm;
  const sixteenthDur = beatDur / 4;

  // Musical scales by seed
  const scales: Record<number, number[]> = {
    1: [45, 48, 50, 52, 55, 57, 60, 64], // A minor pentatonic/natural
    2: [40, 43, 47, 48, 52, 55, 59, 62], // E minor cyber
    3: [48, 52, 55, 59, 62, 64, 67, 71], // C maj7 space
    4: [38, 41, 45, 46, 50, 53, 57, 60], // D minor phrygian
  };
  const scale = scales[spec.seed] || scales[1];
  const bassRootOffsets =
    spec.seed === 1
      ? [0, 0, -2, -4]
      : spec.seed === 2
        ? [0, 3, 5, -2]
        : spec.seed === 3
          ? [0, -3, 2, -5]
          : [0, 1, -2, 0];

  let noiseState = 1234567 + spec.seed * 997;
  const nextNoise = () => {
    noiseState = (noiseState * 1664525 + 1013904223) >>> 0;
    return (noiseState / 0xffffffff) * 2 - 1;
  };

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const beatPos = t / beatDur;
    const beatIdx = Math.floor(beatPos);
    const beatFrac = beatPos - beatIdx;
    const stepPos = t / sixteenthDur;
    const stepIdx = Math.floor(stepPos);
    const stepFrac = stepPos - stepIdx;
    const barIdx = Math.floor(beatIdx / 4) % 4;
    const rootShift = bassRootOffsets[barIdx];

    // 1. Punchy Kick drum on beats (and syncopated for seed 1/4)
    let kick = 0;
    const hasKick =
      spec.seed === 3
        ? beatIdx % 2 === 0
        : beatIdx % 1 === 0;
    if (hasKick && beatFrac < 0.45) {
      const kEnv = Math.exp(-beatFrac * (spec.seed === 3 ? 9 : 14));
      const kFreq = 46 + 135 * Math.exp(-beatFrac * 26);
      kick = Math.sin(2 * Math.PI * kFreq * (beatFrac * beatDur)) * kEnv * 0.62;
    }

    // 2. Snare / Clap on 2 & 4
    let snare = 0;
    if ((beatIdx % 4 === 1 || beatIdx % 4 === 3) && beatFrac < 0.28) {
      const sEnv = Math.exp(-beatFrac * 18);
      const body = Math.sin(2 * Math.PI * 185 * (beatFrac * beatDur)) * 0.35;
      snare = (nextNoise() * 0.55 + body) * sEnv * (spec.seed === 3 ? 0.22 : 0.45);
    }

    // 3. Crisp Hi-Hats on 16th steps
    let hat = 0;
    const hatHit = stepIdx % 2 === 1 || (spec.seed === 4 && stepIdx % 4 === 2);
    if (hatHit && stepFrac < 0.35) {
      const hEnv = Math.exp(-stepFrac * 22);
      hat = nextNoise() * hEnv * (stepIdx % 4 === 2 ? 0.24 : 0.12);
    }

    // 4. Rolling Sub & Acid Saw Bassline
    const bassPattern =
      spec.seed === 2
        ? [0, 0, 12, 0, 0, 7, 0, 12]
        : [0, 0, 0, 7, 0, 0, 5, 3];
    const bassNote = scale[0] - 12 + rootShift + bassPattern[stepIdx % bassPattern.length];
    const bassFreq = midiToFreq(bassNote);
    const bassPhase = (t * bassFreq) % 1;
    const saw = bassPhase * 2 - 1;
    const sub = Math.sin(2 * Math.PI * bassFreq * t);
    const bassEnv = Math.exp(-stepFrac * (spec.seed === 3 ? 2.5 : 5.5));
    const bass = (saw * 0.35 + sub * 0.65) * bassEnv * 0.38;

    // 5. Stereo Arpeggiator / FM Bell Lead
    const arpIdx = (stepIdx * (spec.seed + 1) + Math.floor(stepIdx / 4)) % scale.length;
    const arpNote = scale[arpIdx] + 12 + rootShift;
    const arpFreq = midiToFreq(arpNote);
    const arpEnv = Math.exp(-stepFrac * 6.5);
    const fmMod = Math.sin(2 * Math.PI * arpFreq * 2 * t) * 1.4 * arpEnv;
    const arpWave = Math.sin(2 * Math.PI * arpFreq * t + fmMod);
    const pan = 0.5 + 0.42 * Math.sin(stepIdx * 0.85);
    const arpL = arpWave * arpEnv * 0.24 * (1 - pan * 0.5);
    const arpR = arpWave * arpEnv * 0.24 * (0.5 + pan * 0.5);

    // 6. Lush Space Pad (stereo detuned)
    const padFreq1 = midiToFreq(scale[0] + rootShift);
    const padFreq2 = midiToFreq(scale[2] + rootShift);
    const padFreq3 = midiToFreq(scale[4] + rootShift);
    const padSwell = 0.5 + 0.5 * Math.sin(2 * Math.PI * (t / 6));
    const padL =
      (Math.sin(2 * Math.PI * (padFreq1 * 0.998) * t) +
        Math.sin(2 * Math.PI * (padFreq2 * 1.002) * t) +
        Math.sin(2 * Math.PI * padFreq3 * t)) *
      0.065 *
      padSwell;
    const padR =
      (Math.sin(2 * Math.PI * (padFreq1 * 1.002) * t) +
        Math.sin(2 * Math.PI * (padFreq2 * 0.998) * t) +
        Math.sin(2 * Math.PI * (padFreq3 * 1.001) * t)) *
      0.065 *
      padSwell;

    // Smooth fade-in/out at loop boundaries (150ms)
    let masterEnv = 1;
    if (t < 0.12) masterEnv = t / 0.12;
    else if (t > spec.durationSec - 0.15) masterEnv = Math.max(0, (spec.durationSec - t) / 0.15);

    const mixL = Math.tanh((kick + snare * 0.9 + hat * 0.8 + bass + arpL + padL) * masterEnv);
    const mixR = Math.tanh((kick + snare * 1.05 + hat * 1.1 + bass + arpR + padR) * masterEnv);

    view.setInt16(offset, Math.max(-32767, Math.min(32767, Math.floor(mixL * 30000))), true);
    view.setInt16(offset + 2, Math.max(-32767, Math.min(32767, Math.floor(mixR * 30000))), true);
    offset += 4;
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  wavCache.set(spec.id, url);
  return url;
}

export function createInitialDemoTracks(): AudioTrack[] {
  return DEMO_TRACK_SPECS.map((spec) => ({
    id: spec.id,
    title: spec.title,
    artist: spec.artist,
    album: spec.album,
    duration: spec.durationSec,
    url: generateDemoWavUrl(spec),
    isDemo: true,
    demoSeed: spec.seed,
    format: 'WAV 22kHz',
    bpm: spec.bpm,
  }));
}
