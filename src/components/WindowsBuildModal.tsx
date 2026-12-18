import React from 'react';
import { CheckCircle2, FileCode2, Terminal, X } from 'lucide-react';
import { SKIN_THEMES, SkinColorTheme } from '../types/audio';

interface WindowsBuildModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: SkinColorTheme;
}

export const WindowsBuildModal: React.FC<WindowsBuildModalProps> = ({
  isOpen,
  onClose,
  theme,
}) => {
  if (!isOpen) return null;
  const palette = SKIN_THEMES[theme];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="win11-build-title"
    >
      <div className="w-full max-w-2xl rounded-xl bg-slate-950 border border-slate-800 shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-slate-900/80 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Terminal className="w-4 h-4" style={{ color: palette.bright }} />
            <h2
              id="win11-build-title"
              className="text-base font-semibold font-display tracking-wide text-slate-100"
            >
              Windows 11 Electron & Build Automatica GitHub (.exe)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Chiudi finestra"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto text-sm text-slate-300 leading-relaxed">
          <p className="text-slate-300">
            Il progetto include già la configurazione completa per eseguire l&apos;app come finestra trasparente su{' '}
            <strong className="text-white">Windows 11</strong> con Electron e generare automaticamente il file{' '}
            <code className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-xs font-mono text-sky-300">
              .exe
            </code>{' '}
            tramite GitHub Actions.
          </p>

          {/* Included Files */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              File inclusi nel repository
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 flex items-start gap-2.5">
                <FileCode2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: palette.primary }} />
                <div>
                  <div className="font-mono text-slate-100">electron/main.cjs</div>
                  <div className="text-slate-400 mt-0.5">
                    Finestra trasparente frameless, dialog file Windows 11 e ridimensionamento widget.
                  </div>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 flex items-start gap-2.5">
                <FileCode2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: palette.primary }} />
                <div>
                  <div className="font-mono text-slate-100">electron/preload.cjs</div>
                  <div className="text-slate-400 mt-0.5">
                    Bridge sicuro IPC per controlli finestra e caricamento brani locali.
                  </div>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 flex items-start gap-2.5">
                <FileCode2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: palette.primary }} />
                <div>
                  <div className="font-mono text-slate-100">electron-builder.yml</div>
                  <div className="text-slate-400 mt-0.5">
                    Target Windows 11 x64 (Installer NSIS + versione Portable .exe).
                  </div>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: palette.primary }} />
                <div>
                  <div className="font-mono text-slate-100">.github/workflows/build-windows.yml</div>
                  <div className="text-slate-400 mt-0.5">
                    Compila su runner windows-latest e pubblica gli artefatti .exe.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* GitHub Workflow Steps */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Come generare l&apos;.exe su GitHub
            </h3>
            <ol className="space-y-2 text-xs text-slate-300 list-decimal list-inside">
              <li>
                Sincronizza o carica questo codice sul tuo repository GitHub.
              </li>
              <li>
                Ad ogni push su <code className="font-mono text-sky-300">main</code> (o avviando manualmente il workflow dalla scheda{' '}
                <strong className="text-white">Actions</strong>), GitHub compila automaticamente l&apos;installer e il file portatile per Windows 11.
              </li>
              <li>
                Scarica il pacchetto <strong className="text-white">AlienMorph-Player-Windows11-x64</strong> dalla sezione{' '}
                <strong className="text-white">Artifacts</strong> del workflow (o da <strong className="text-white">Releases</strong> se crei un tag{' '}
                <code className="font-mono text-sky-300">v1.0.0</code>).
              </li>
            </ol>
          </div>

          {/* Local Windows 11 commands */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Compilazione locale su Windows 11 (opzionale)
            </h3>
            <pre className="p-3 rounded-lg bg-slate-900 border border-slate-800 font-mono text-xs text-sky-200 overflow-x-auto">
{`npm install
npm run electron:build:win`}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-900/60 border-t border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition-colors cursor-pointer"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
};
