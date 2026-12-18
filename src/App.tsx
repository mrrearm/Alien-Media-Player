import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Monitor, Pin, Upload } from 'lucide-react';
import { AlienAudioEngine } from './audio/audioEngine';
import { createInitialDemoTracks } from './audio/demoTracks';
import { AlienSkinPlayer } from './components/AlienSkinPlayer';
import { GraphicEqualizer } from './components/GraphicEqualizer';
import { PlaylistDrawer } from './components/PlaylistDrawer';
import { VisualizerStage } from './components/VisualizerStage';
import { WindowsBuildModal } from './components/WindowsBuildModal';
import {
  AudioTrack,
  EQ_PRESETS,
  RepeatMode,
  SKIN_THEMES,
  SkinColorTheme,
  VisualizerMode,
} from './types/audio';

const SETTINGS_KEY = 'alienmorph_player_settings_v1';

interface SavedSettings {
  volume: number;
  eqEnabled: boolean;
  bands: number[];
  preamp: number;
  activePresetId: string;
  bassBoost: boolean;
  spatializer: boolean;
  visualizerMode: VisualizerMode;
  theme: SkinColorTheme;
}

const DEFAULT_SETTINGS: SavedSettings = {
  volume: 0.8,
  eqEnabled: true,
  bands: [...EQ_PRESETS[1].bands], // 'Alien Deep' default punch
  preamp: 0,
  activePresetId: 'alien',
  bassBoost: false,
  spatializer: false,
  visualizerMode: 'bars',
  theme: 'cyan',
};

function loadSettings(): SavedSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SavedSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      bands:
        Array.isArray(parsed.bands) && parsed.bands.length === 10
          ? parsed.bands
          : DEFAULT_SETTINGS.bands,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const initialSettings = useMemo(() => loadSettings(), []);
  const engineRef = useRef<AlienAudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new AlienAudioEngine();
  }
  const engine = engineRef.current;

  const isElectron = Boolean(window.electronAPI?.isElectron);

  // Skin & Workspace State (launches directly as floating transparent widget in Windows 11 Electron)
  const [skinOpen, setSkinOpen] = useState(true);
  const [widgetOnly, setWidgetOnly] = useState(() => Boolean(window.electronAPI?.isElectron));
  const [showVisualizer, setShowVisualizer] = useState(true);
  const [showEq, setShowEq] = useState(true);
  const [showPlaylist, setShowPlaylist] = useState(true);
  const [showBuildModal, setShowBuildModal] = useState(false);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);

  // Tracks & Transport State
  const [tracks, setTracks] = useState<AudioTrack[]>(() => createInitialDemoTracks());
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(() => {
    const demos = createInitialDemoTracks();
    return demos[0]?.id ?? null;
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(24);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');

  // Audio DSP & Visualizer State
  const [volume, setVolume] = useState(initialSettings.volume);
  const [eqEnabled, setEqEnabled] = useState(initialSettings.eqEnabled);
  const [bands, setBands] = useState<number[]>(initialSettings.bands);
  const [preamp, setPreamp] = useState(initialSettings.preamp);
  const [activePresetId, setActivePresetId] = useState(initialSettings.activePresetId);
  const [bassBoost, setBassBoost] = useState(initialSettings.bassBoost);
  const [spatializer, setSpatializer] = useState(initialSettings.spatializer);
  const [visualizerMode, setVisualizerMode] = useState<VisualizerMode>(
    initialSettings.visualizerMode
  );
  const [theme, setTheme] = useState<SkinColorTheme>(initialSettings.theme);

  // Live Audio Metering for Skin LEDs & Alienhead Eyes
  const [bassEnergy, setBassEnergy] = useState(0);
  const [miniSpectrum, setMiniSpectrum] = useState<number[]>([0.2, 0.35, 0.5, 0.3, 0.25, 0.15]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentTrackIndex = useMemo(
    () => tracks.findIndex((t) => t.id === currentTrackId),
    [tracks, currentTrackId]
  );
  const currentTrack = currentTrackIndex >= 0 ? tracks[currentTrackIndex] : null;

  // Persist settings
  useEffect(() => {
    try {
      const payload: SavedSettings = {
        volume,
        eqEnabled,
        bands,
        preamp,
        activePresetId,
        bassBoost,
        spatializer,
        visualizerMode,
        theme,
      };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [
    volume,
    eqEnabled,
    bands,
    preamp,
    activePresetId,
    bassBoost,
    spatializer,
    visualizerMode,
    theme,
  ]);

  // Sync DSP settings to engine
  useEffect(() => {
    engine.setVolume(volume);
  }, [engine, volume]);

  useEffect(() => {
    engine.setEqEnabled(eqEnabled);
  }, [engine, eqEnabled]);

  useEffect(() => {
    engine.setAllEqBands(bands);
  }, [engine, bands]);

  useEffect(() => {
    engine.setPreamp(preamp);
  }, [engine, preamp]);

  useEffect(() => {
    engine.setBassBoost(bassBoost);
  }, [engine, bassBoost]);

  useEffect(() => {
    engine.setSpatializer(spatializer);
  }, [engine, spatializer]);

  // Load initial track URL without autoplaying
  useEffect(() => {
    if (currentTrack && !engine.element.src) {
      engine.loadSource(currentTrack.url);
    }
  }, [currentTrack, engine]);

  const playTrack = useCallback(
    async (track: AudioTrack) => {
      setCurrentTrackId(track.id);
      setCurrentTime(0);
      try {
        await engine.loadAndPlay(track.url);
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    },
    [engine]
  );

  const handleNext = useCallback(() => {
    if (tracks.length === 0) return;
    if (shuffle && tracks.length > 1) {
      let nextIdx = Math.floor(Math.random() * tracks.length);
      if (nextIdx === currentTrackIndex) {
        nextIdx = (nextIdx + 1) % tracks.length;
      }
      void playTrack(tracks[nextIdx]);
      return;
    }
    const nextIdx = (currentTrackIndex + 1) % tracks.length;
    void playTrack(tracks[nextIdx]);
  }, [tracks, shuffle, currentTrackIndex, playTrack]);

  const handlePrev = useCallback(() => {
    if (tracks.length === 0) return;
    if (engine.element.currentTime > 3) {
      engine.seek(0);
      setCurrentTime(0);
      return;
    }
    const prevIdx = (currentTrackIndex - 1 + tracks.length) % tracks.length;
    void playTrack(tracks[prevIdx]);
  }, [tracks, currentTrackIndex, engine, playTrack]);

  // Wire HTMLAudioElement events
  useEffect(() => {
    const audio = engine.element;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onLoadedMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
        if (currentTrackId) {
          setTracks((prev) =>
            prev.map((t) =>
              t.id === currentTrackId && (!t.duration || t.duration === 0)
                ? { ...t, duration: audio.duration }
                : t
            )
          );
        }
      }
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      if (repeatMode === 'one') {
        audio.currentTime = 0;
        void audio.play();
      } else if (repeatMode === 'all' || currentTrackIndex < tracks.length - 1) {
        handleNext();
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMeta);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMeta);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
    };
  }, [engine, repeatMode, currentTrackIndex, tracks.length, currentTrackId, handleNext]);

  // Live bass & mini-spectrum loop for the Alienhead skin
  useEffect(() => {
    if (!isPlaying) {
      setBassEnergy(0);
      setMiniSpectrum([0.18, 0.28, 0.35, 0.22, 0.2, 0.14]);
      return;
    }

    let rafId = 0;
    const freqBuf = new Uint8Array(new ArrayBuffer(512));
    let lastUpdate = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (now - lastUpdate < 45) return; // ~22fps smooth skin LED update without overhead
      lastUpdate = now;

      if (engine.getFrequencyData(freqBuf)) {
        let bassSum = 0;
        for (let i = 0; i < 12; i++) bassSum += freqBuf[i];
        setBassEnergy(bassSum / (12 * 255));

        const slices = [2, 8, 22, 48, 95, 160];
        setMiniSpectrum(slices.map((idx) => Math.min(1, freqBuf[idx] / 255)));
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [engine, isPlaying]);

  const handlePlayPause = useCallback(async () => {
    if (!currentTrack && tracks.length > 0) {
      await playTrack(tracks[0]);
      return;
    }
    if (isPlaying) {
      engine.pause();
      setIsPlaying(false);
    } else if (currentTrack) {
      try {
        await engine.loadAndPlay(currentTrack.url);
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  }, [currentTrack, tracks, isPlaying, engine, playTrack]);

  const handleStop = useCallback(() => {
    engine.stop();
    setIsPlaying(false);
    setCurrentTime(0);
  }, [engine]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        void handlePlayPause();
      } else if (e.code === 'ArrowRight') {
        engine.seek(engine.element.currentTime + 5);
      } else if (e.code === 'ArrowLeft') {
        engine.seek(Math.max(0, engine.element.currentTime - 5));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePlayPause, engine]);

  // Add local audio files (Web FileList or Electron native dialog)
  const addFilesFromList = useCallback(
    (fileList: FileList) => {
      const added: AudioTrack[] = [];
      Array.from(fileList).forEach((file) => {
        if (!file.type.startsWith('audio/') && !/\.(mp3|wav|flac|ogg|m4a|aac|opus|wma)$/i.test(file.name)) {
          return;
        }
        const url = URL.createObjectURL(file);
        const ext = file.name.split('.').pop()?.toUpperCase() || 'AUDIO';
        const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
        added.push({
          id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          title: cleanTitle,
          artist: 'Libreria Locale',
          album: 'File Caricato',
          duration: 0,
          url,
          format: ext,
        });
      });

      if (added.length > 0) {
        setTracks((prev) => [...prev, ...added]);
        void playTrack(added[0]);
      }
    },
    [playTrack]
  );

  const handleOpenFiles = useCallback(async () => {
    if (window.electronAPI?.openAudioFiles) {
      const items = await window.electronAPI.openAudioFiles();
      if (items.length > 0) {
        const added: AudioTrack[] = items.map((item) => {
          const blob = new Blob([item.buffer]);
          const url = URL.createObjectURL(blob);
          return {
            id: `elec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            title: item.name.replace(/\.[^/.]+$/, ''),
            artist: 'Windows 11 Locale',
            album: 'File Audio',
            duration: 0,
            url,
            format: item.ext,
          };
        });
        setTracks((prev) => [...prev, ...added]);
        void playTrack(added[0]);
      }
      return;
    }
    fileInputRef.current?.click();
  }, [playTrack]);

  const handleRemoveTrack = (id: string) => {
    setTracks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleBandChange = (idx: number, gainDb: number) => {
    setBands((prev) => {
      const next = [...prev];
      next[idx] = gainDb;
      return next;
    });
    setActivePresetId('custom');
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = EQ_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setBands([...preset.bands]);
    if (typeof preset.preamp === 'number') setPreamp(preset.preamp);
    setActivePresetId(preset.id);
    if (!eqEnabled) setEqEnabled(true);
  };

  const handleResetFlat = () => {
    setBands(new Array(10).fill(0));
    setPreamp(0);
    setActivePresetId('flat');
  };

  const handleCycleRepeat = () => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  };

  const handleToggleWidgetMode = () => {
    const next = !widgetOnly;
    setWidgetOnly(next);
    if (window.electronAPI?.setWindowSize) {
      if (next) {
        window.electronAPI.setWindowSize(440, 640);
      } else {
        window.electronAPI.setWindowSize(1180, 760);
      }
    }
  };

  const handleToggleAlwaysOnTop = async () => {
    if (!window.electronAPI?.toggleAlwaysOnTop) return;
    const nextState = await window.electronAPI.toggleAlwaysOnTop(!alwaysOnTop);
    setAlwaysOnTop(nextState);
  };

  const palette = SKIN_THEMES[theme];

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          e.preventDefault();
          addFilesFromList(e.dataTransfer.files);
        }
      }}
      className={`min-h-screen flex flex-col ${
        isElectron && widgetOnly ? 'bg-transparent' : 'bg-[#06090f]'
      } text-slate-100`}
    >
      {/* Hidden Web Audio File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            addFilesFromList(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Top Navigation Bar (3-zone contract, also acts as Electron drag bar) */}
      {!widgetOnly && (
        <header className="electron-drag flex items-center justify-between gap-8 px-6 py-3.5 bg-slate-950/90 border-b border-slate-800/90">
          {/* Zone 1: Single-line Brand Title */}
          <div className="text-lg font-bold font-display tracking-tight text-slate-100 whitespace-nowrap shrink-0">
            AlienMorph
          </div>

          {/* Zone 2: Clean single-line module toggles */}
          <nav className="electron-no-drag hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            <button
              type="button"
              onClick={() => setShowVisualizer((v) => !v)}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showVisualizer ? 'text-white underline underline-offset-4' : ''
              }`}
              style={showVisualizer ? { textDecorationColor: palette.primary } : undefined}
            >
              Effetti Visivi
            </button>
            <button
              type="button"
              onClick={() => setShowEq((v) => !v)}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showEq ? 'text-white underline underline-offset-4' : ''
              }`}
              style={showEq ? { textDecorationColor: palette.primary } : undefined}
            >
              Equalizzatore
            </button>
            <button
              type="button"
              onClick={() => setShowPlaylist((v) => !v)}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showPlaylist ? 'text-white underline underline-offset-4' : ''
              }`}
              style={showPlaylist ? { textDecorationColor: palette.primary } : undefined}
            >
              Playlist
            </button>
            <button
              type="button"
              onClick={handleToggleWidgetMode}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Solo Skin
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="electron-no-drag flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowBuildModal(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{ boxShadow: `inset 0 -2px 0 ${palette.primary}` }}
            >
              Build Win11 .EXE
            </button>
          </div>
        </header>
      )}

      {/* Main Content Workspace */}
      <main
        className={`flex-1 w-full mx-auto ${
          widgetOnly
            ? 'flex flex-col items-center justify-center p-4'
            : 'max-w-[1440px] px-4 sm:px-6 py-6'
        }`}
      >
        {widgetOnly ? (
          <div className="group flex flex-col items-center gap-2">
            <div
              className={`electron-no-drag flex items-center gap-2 transition-opacity duration-200 ${
                isElectron
                  ? 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                  : 'opacity-100'
              }`}
            >
              <button
                type="button"
                onClick={handleToggleWidgetMode}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900/90 border border-slate-700 text-slate-200 hover:text-white cursor-pointer"
              >
                <Monitor className="w-3.5 h-3.5" style={{ color: palette.bright }} />
                <span>Console Completa</span>
              </button>
              {isElectron && (
                <button
                  type="button"
                  onClick={handleToggleAlwaysOnTop}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                    alwaysOnTop
                      ? 'bg-slate-800 border-sky-500 text-white'
                      : 'bg-slate-900/90 border-slate-700 text-slate-300'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                  <span>In primo piano</span>
                </button>
              )}
            </div>

            <AlienSkinPlayer
              isOpen={skinOpen}
              onToggleOpen={() => setSkinOpen((o) => !o)}
              isPlaying={isPlaying}
              onPlayPause={() => void handlePlayPause()}
              onStop={handleStop}
              onPrev={handlePrev}
              onNext={handleNext}
              currentTime={currentTime}
              duration={duration}
              onSeek={(t) => {
                engine.seek(t);
                setCurrentTime(t);
              }}
              volume={volume}
              onVolumeChange={setVolume}
              shuffle={shuffle}
              onToggleShuffle={() => setShuffle((s) => !s)}
              repeatMode={repeatMode}
              onCycleRepeat={handleCycleRepeat}
              currentTrack={currentTrack}
              trackIndex={Math.max(0, currentTrackIndex)}
              totalTracks={tracks.length}
              bassEnergy={bassEnergy}
              miniSpectrum={miniSpectrum}
              showEq={showEq}
              onToggleEq={() => {
                setShowEq(true);
                handleToggleWidgetMode();
              }}
              showPlaylist={showPlaylist}
              onTogglePlaylist={() => {
                setShowPlaylist(true);
                handleToggleWidgetMode();
              }}
              showVisualizer={showVisualizer}
              onToggleVisualizer={() => {
                setShowVisualizer(true);
                handleToggleWidgetMode();
              }}
              onOpenFiles={() => void handleOpenFiles()}
              theme={theme}
              floatingTransparent={isElectron && widgetOnly}
              onMinimizeWindow={window.electronAPI?.minimize}
              onCloseWindow={window.electronAPI?.close}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-6 items-start">
            {/* Left Focal Anchor: Animated AlienMorph WMP Skin */}
            <section className="flex flex-col items-center rounded-xl bg-slate-950/60 border border-slate-800/80 p-4 sm:p-5">
              {/* Compact Skin Utility Row */}
              <div className="w-full flex items-center justify-between gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => setSkinOpen((o) => !o)}
                  className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 border border-slate-800 text-slate-200 hover:border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {skinOpen ? 'Comprimi Guscio' : 'Apri Guscio Alien'}
                </button>

                {/* LED Color Theme Switcher */}
                <div className="flex items-center gap-1.5" role="group" aria-label="Colore LED skin">
                  {(Object.keys(SKIN_THEMES) as SkinColorTheme[]).map((key) => {
                    const item = SKIN_THEMES[key];
                    const selected = theme === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setTheme(key)}
                        aria-label={item.label}
                        title={item.label}
                        className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                          selected ? 'scale-110 border-white' : 'border-slate-700 opacity-75 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: item.primary }}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => void handleOpenFiles()}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md bg-slate-900 border border-slate-800 text-slate-200 hover:border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                  title="Carica MP3, WAV o FLAC dal computer"
                >
                  <Upload className="w-3.5 h-3.5" style={{ color: palette.bright }} />
                  <span>Apri File</span>
                </button>
              </div>

              <AlienSkinPlayer
                isOpen={skinOpen}
                onToggleOpen={() => setSkinOpen((o) => !o)}
                isPlaying={isPlaying}
                onPlayPause={() => void handlePlayPause()}
                onStop={handleStop}
                onPrev={handlePrev}
                onNext={handleNext}
                currentTime={currentTime}
                duration={duration}
                onSeek={(t) => {
                  engine.seek(t);
                  setCurrentTime(t);
                }}
                volume={volume}
                onVolumeChange={setVolume}
                shuffle={shuffle}
                onToggleShuffle={() => setShuffle((s) => !s)}
                repeatMode={repeatMode}
                onCycleRepeat={handleCycleRepeat}
                currentTrack={currentTrack}
                trackIndex={Math.max(0, currentTrackIndex)}
                totalTracks={tracks.length}
                bassEnergy={bassEnergy}
                miniSpectrum={miniSpectrum}
                showEq={showEq}
                onToggleEq={() => setShowEq((v) => !v)}
                showPlaylist={showPlaylist}
                onTogglePlaylist={() => setShowPlaylist((v) => !v)}
                showVisualizer={showVisualizer}
                onToggleVisualizer={() => setShowVisualizer((v) => !v)}
                onOpenFiles={() => void handleOpenFiles()}
                theme={theme}
                onMinimizeWindow={window.electronAPI?.minimize}
                onCloseWindow={window.electronAPI?.close}
              />

              {/* Mobile Quick Module Toggles */}
              <div className="mt-4 flex md:hidden flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowVisualizer((v) => !v)}
                  className="px-3 py-1.5 text-xs rounded-md bg-slate-900 border border-slate-800 text-slate-200"
                >
                  Effetti Visivi
                </button>
                <button
                  type="button"
                  onClick={() => setShowEq((v) => !v)}
                  className="px-3 py-1.5 text-xs rounded-md bg-slate-900 border border-slate-800 text-slate-200"
                >
                  Equalizzatore
                </button>
                <button
                  type="button"
                  onClick={() => setShowPlaylist((v) => !v)}
                  className="px-3 py-1.5 text-xs rounded-md bg-slate-900 border border-slate-800 text-slate-200"
                >
                  Playlist
                </button>
                <button
                  type="button"
                  onClick={handleToggleWidgetMode}
                  className="px-3 py-1.5 text-xs rounded-md bg-slate-900 border border-slate-800 text-slate-200"
                >
                  Solo Skin
                </button>
              </div>
            </section>

            {/* Right Workspace Column: Visual Effects + 10-Band EQ + Playlist */}
            <section className="space-y-5 min-w-0">
              {showVisualizer && (
                <VisualizerStage
                  engine={engine}
                  isPlaying={isPlaying}
                  mode={visualizerMode}
                  onModeChange={setVisualizerMode}
                  theme={theme}
                  trackTitle={currentTrack?.title}
                />
              )}

              {showEq && (
                <GraphicEqualizer
                  eqEnabled={eqEnabled}
                  onToggleEqEnabled={() => setEqEnabled((v) => !v)}
                  bands={bands}
                  onBandChange={handleBandChange}
                  preamp={preamp}
                  onPreampChange={setPreamp}
                  activePresetId={activePresetId}
                  onSelectPreset={handleSelectPreset}
                  onResetFlat={handleResetFlat}
                  bassBoost={bassBoost}
                  onToggleBassBoost={() => setBassBoost((v) => !v)}
                  spatializer={spatializer}
                  onToggleSpatializer={() => setSpatializer((v) => !v)}
                  theme={theme}
                />
              )}

              {showPlaylist && (
                <PlaylistDrawer
                  tracks={tracks}
                  currentTrackId={currentTrackId}
                  isPlaying={isPlaying}
                  onSelectTrack={(track) => void playTrack(track)}
                  onRemoveTrack={handleRemoveTrack}
                  onOpenFiles={() => void handleOpenFiles()}
                  onFilesDropped={addFilesFromList}
                  theme={theme}
                />
              )}

              {!showVisualizer && !showEq && !showPlaylist && (
                <div className="p-10 rounded-xl bg-slate-950/80 border border-slate-800 text-center space-y-3">
                  <p className="text-sm text-slate-300">
                    Tutti i pannelli laterali sono nascosti. Usa i pulsanti sullo chassis Alien o la barra superiore per riaprirli.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowVisualizer(true);
                      setShowEq(true);
                      setShowPlaylist(true);
                    }}
                    className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 cursor-pointer"
                  >
                    Mostra Tutti i Pannelli
                  </button>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <WindowsBuildModal
        isOpen={showBuildModal}
        onClose={() => setShowBuildModal(false)}
        theme={theme}
      />
    </div>
  );
}
