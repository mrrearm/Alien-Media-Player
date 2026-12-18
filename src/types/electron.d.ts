export interface ElectronFileItem {
  name: string;
  path: string;
  dataUrl?: string;
}

export interface ElectronAPI {
  isElectron: boolean;
  platform: string;
  minimize: () => void;
  close: () => void;
  toggleAlwaysOnTop: (flag: boolean) => Promise<boolean>;
  setWindowSize: (width: number, height: number) => void;
  openAudioFiles: () => Promise<Array<{ name: string; buffer: ArrayBuffer; ext: string }>>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
