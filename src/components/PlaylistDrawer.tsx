import React, { useMemo, useState } from 'react';
import { FolderPlus, Music2, Search, Trash2, Upload } from 'lucide-react';
import { AudioTrack, SKIN_THEMES, SkinColorTheme } from '../types/audio';

interface PlaylistDrawerProps {
  tracks: AudioTrack[];
  currentTrackId: string | null;
  isPlaying: boolean;
  onSelectTrack: (track: AudioTrack) => void;
  onRemoveTrack: (id: string) => void;
  onOpenFiles: () => void;
  onFilesDropped: (files: FileList) => void;
  theme: SkinColorTheme;
}

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '--:--';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PlaylistDrawer: React.FC<PlaylistDrawerProps> = ({
  tracks,
  currentTrackId,
  isPlaying,
  onSelectTrack,
  onRemoveTrack,
  onOpenFiles,
  onFilesDropped,
  theme,
}) => {
  const [query, setQuery] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const palette = SKIN_THEMES[theme];

  const filteredTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q)
    );
  }, [tracks, query]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesDropped(e.dataTransfer.files);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      className={`rounded-xl bg-slate-950/90 border transition-colors overflow-hidden flex flex-col ${
        isDragOver ? 'border-sky-400 bg-sky-950/20' : 'border-slate-800'
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-900/75 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-semibold font-display tracking-wide text-slate-100 whitespace-nowrap">
            Playlist & Libreria
          </h2>
          <span className="text-xs font-mono-tabular text-slate-400">
            · {tracks.length} {tracks.length === 1 ? 'brano' : 'brani'}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenFiles}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <FolderPlus className="w-3.5 h-3.5" style={{ color: palette.bright }} />
          <span>Aggiungi Audio</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="px-3 pt-3 pb-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtra brani per titolo o artista..."
            aria-label="Filtra playlist"
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-900/80 border border-slate-800 rounded-md text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>

      {/* Track List */}
      <div className="max-h-[220px] overflow-y-auto px-3 pb-3 space-y-1">
        {filteredTracks.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            Nessun brano trovato. Trascina qui i tuoi file MP3, WAV, FLAC o OGG.
          </div>
        ) : (
          filteredTracks.map((track, idx) => {
            const active = track.id === currentTrackId;
            return (
              <div
                key={track.id}
                onClick={() => onSelectTrack(track)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onSelectTrack(track)}
                className={`group flex items-center justify-between gap-3 px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white border-slate-700'
                    : 'bg-transparent text-slate-300 border-transparent hover:bg-slate-900/50 hover:border-slate-800/80'
                }`}
                style={
                  active
                    ? { boxShadow: `inset 2px 0 0 ${palette.primary}` }
                    : undefined
                }
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="w-5 text-right text-[11px] font-mono-tabular text-slate-500 shrink-0">
                    {active && isPlaying ? (
                      <Music2 className="w-3.5 h-3.5 inline" style={{ color: palette.bright }} />
                    ) : (
                      String(idx + 1).padStart(2, '0')
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium truncate">
                      {track.title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {track.artist} · {track.format}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-mono-tabular text-slate-400">
                    {formatDuration(track.duration)}
                  </span>
                  {!track.isDemo && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveTrack(track.id);
                      }}
                      className="p-1 rounded text-slate-500 hover:text-rose-400 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                      aria-label={`Rimuovi ${track.title}`}
                      title="Rimuovi dalla playlist"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Dropzone Hint Footer */}
      <div className="px-4 py-2 bg-slate-900/50 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <Upload className="w-3 h-3 text-slate-500" />
          <span>Trascina MP3, WAV, FLAC, OGG o M4A direttamente qui</span>
        </span>
      </div>
    </div>
  );
};
