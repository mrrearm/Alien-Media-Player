import { EQ_FREQUENCIES } from '../types/audio';

export class AlienAudioEngine {
  private audioEl: HTMLAudioElement;
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private preampNode: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private bassBoostFilter: BiquadFilterNode | null = null;
  private splitter: ChannelSplitterNode | null = null;
  private merger: ChannelMergerNode | null = null;
  private delayL: DelayNode | null = null;
  private delayR: DelayNode | null = null;
  private spatialDryGain: GainNode | null = null;
  private spatialWetGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;

  private currentEqGains: number[] = new Array(10).fill(0);
  private currentPreampDb = 0;
  private currentEqEnabled = true;
  private currentBassBoost = false;
  private currentSpatializer = false;
  private currentVolume = 0.8;

  constructor() {
    this.audioEl = new Audio();
    this.audioEl.crossOrigin = 'anonymous';
    this.audioEl.preload = 'auto';
  }

  public get element(): HTMLAudioElement {
    return this.audioEl;
  }

  private ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const source = ctx.createMediaElementSource(this.audioEl);
    this.sourceNode = source;

    const preamp = ctx.createGain();
    preamp.gain.value = this.dbToLinear(this.currentEqEnabled ? this.currentPreampDb : 0);
    this.preampNode = preamp;

    // 10-band graphic EQ chain
    this.eqFilters = EQ_FREQUENCIES.map((band, idx) => {
      const filter = ctx.createBiquadFilter();
      if (idx === 0) filter.type = 'lowshelf';
      else if (idx === EQ_FREQUENCIES.length - 1) filter.type = 'highshelf';
      else {
        filter.type = 'peaking';
        filter.Q.value = 1.41;
      }
      filter.frequency.value = band.frequency;
      filter.gain.value = this.currentEqEnabled ? this.currentEqGains[idx] : 0;
      return filter;
    });

    // Dedicated Bass Boost (SRS / TruBass inspired)
    const bassFilter = ctx.createBiquadFilter();
    bassFilter.type = 'lowshelf';
    bassFilter.frequency.value = 85;
    bassFilter.gain.value = this.currentBassBoost ? 6.5 : 0;
    this.bassBoostFilter = bassFilter;

    // Stereo Spatializer (subtle Haas widening)
    const dryGain = ctx.createGain();
    const wetGain = ctx.createGain();
    const splitter = ctx.createChannelSplitter(2);
    const merger = ctx.createChannelMerger(2);
    const delayL = ctx.createDelay(0.05);
    const delayR = ctx.createDelay(0.05);
    delayL.delayTime.value = 0.008;
    delayR.delayTime.value = 0.013;

    dryGain.gain.value = this.currentSpatializer ? 0.85 : 1;
    wetGain.gain.value = this.currentSpatializer ? 0.34 : 0;

    this.spatialDryGain = dryGain;
    this.spatialWetGain = wetGain;
    this.splitter = splitter;
    this.merger = merger;
    this.delayL = delayL;
    this.delayR = delayR;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.currentVolume;
    this.masterGain = masterGain;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.78;
    analyser.minDecibels = -92;
    analyser.maxDecibels = -12;
    this.analyser = analyser;

    // Connect chain: source -> preamp -> eq[0..9] -> bassFilter -> (dry + spatial wet) -> masterGain -> analyser -> destination
    source.connect(preamp);
    let prev: AudioNode = preamp;
    for (const f of this.eqFilters) {
      prev.connect(f);
      prev = f;
    }
    prev.connect(bassFilter);

    bassFilter.connect(dryGain);
    dryGain.connect(masterGain);

    bassFilter.connect(splitter);
    splitter.connect(delayL, 0);
    splitter.connect(delayR, 1);
    // Cross-invert delayed channels lightly for wide 3D stage
    delayL.connect(merger, 0, 1);
    delayR.connect(merger, 0, 0);
    merger.connect(wetGain);
    wetGain.connect(masterGain);

    masterGain.connect(analyser);
    analyser.connect(ctx.destination);
  }

  private dbToLinear(db: number): number {
    return Math.pow(10, db / 20);
  }

  public async loadAndPlay(url: string): Promise<void> {
    this.ensureContext();
    if (this.audioEl.src !== url) {
      this.audioEl.src = url;
      this.audioEl.load();
    }
    await this.audioEl.play();
  }

  public loadSource(url: string) {
    if (this.audioEl.src !== url) {
      this.audioEl.src = url;
      this.audioEl.load();
    }
  }

  public async play(): Promise<void> {
    this.ensureContext();
    await this.audioEl.play();
  }

  public pause() {
    this.audioEl.pause();
  }

  public stop() {
    this.audioEl.pause();
    this.audioEl.currentTime = 0;
  }

  public seek(seconds: number) {
    if (!Number.isFinite(seconds)) return;
    const dur = this.audioEl.duration;
    if (Number.isFinite(dur) && dur > 0) {
      this.audioEl.currentTime = Math.max(0, Math.min(dur, seconds));
    }
  }

  public setVolume(vol: number) {
    this.currentVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.currentVolume, this.ctx.currentTime, 0.015);
    } else {
      this.audioEl.volume = this.currentVolume;
    }
  }

  public setEqBand(index: number, gainDb: number) {
    const clamped = Math.max(-12, Math.min(12, gainDb));
    this.currentEqGains[index] = clamped;
    const filter = this.eqFilters[index];
    if (filter && this.ctx) {
      filter.gain.setTargetAtTime(
        this.currentEqEnabled ? clamped : 0,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public setAllEqBands(gains: number[]) {
    gains.forEach((g, idx) => this.setEqBand(idx, g));
  }

  public setPreamp(db: number) {
    this.currentPreampDb = Math.max(-12, Math.min(12, db));
    if (this.preampNode && this.ctx) {
      this.preampNode.gain.setTargetAtTime(
        this.dbToLinear(this.currentEqEnabled ? this.currentPreampDb : 0),
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public setEqEnabled(enabled: boolean) {
    this.currentEqEnabled = enabled;
    if (this.ctx) {
      if (this.preampNode) {
        this.preampNode.gain.setTargetAtTime(
          this.dbToLinear(enabled ? this.currentPreampDb : 0),
          this.ctx.currentTime,
          0.02
        );
      }
      this.eqFilters.forEach((f, idx) => {
        f.gain.setTargetAtTime(enabled ? this.currentEqGains[idx] : 0, this.ctx!.currentTime, 0.02);
      });
    }
  }

  public setBassBoost(enabled: boolean) {
    this.currentBassBoost = enabled;
    if (this.bassBoostFilter && this.ctx) {
      this.bassBoostFilter.gain.setTargetAtTime(enabled ? 6.5 : 0, this.ctx.currentTime, 0.03);
    }
  }

  public setSpatializer(enabled: boolean) {
    this.currentSpatializer = enabled;
    if (this.ctx && this.spatialDryGain && this.spatialWetGain) {
      this.spatialDryGain.gain.setTargetAtTime(enabled ? 0.85 : 1, this.ctx.currentTime, 0.03);
      this.spatialWetGain.gain.setTargetAtTime(enabled ? 0.34 : 0, this.ctx.currentTime, 0.03);
    }
  }

  public getFrequencyBinCount(): number {
    return this.analyser ? this.analyser.frequencyBinCount : 1024;
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public getTimeDomainData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteTimeDomainData(target);
    return true;
  }

  public getBassEnergy(): number {
    if (!this.analyser) return 0;
    const buf = new Uint8Array(32);
    this.analyser.getByteFrequencyData(buf);
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += buf[i];
    return sum / (12 * 255);
  }
}
