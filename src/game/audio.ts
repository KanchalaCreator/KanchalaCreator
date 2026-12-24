// Playful procedural Web Audio sound synthesizer for Pinecrest Plow.

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous loop nodes
  private engineOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private scrapeSource: AudioBufferSourceNode | null = null;
  private scrapeFilter: BiquadFilterNode | null = null;
  private scrapeGain: GainNode | null = null;

  private driftSource: AudioBufferSourceNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;

  private muted = false;
  private unlocked = false;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);

      // Shared white-ish snow noise buffer (2s)
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.72 * b0 + w * 0.28;
        b1 = 0.9 * b1 + w * 0.1;
        data[i] = Math.max(-1, Math.min(1, w * 0.45 + b0 * 0.4 + b1 * 0.25));
      }
      this.noiseBuffer = buf;

      // Engine purr
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 54;
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 180;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc.start();

      // Snow scrape loop
      this.scrapeSource = this.ctx.createBufferSource();
      this.scrapeSource.buffer = this.noiseBuffer;
      this.scrapeSource.loop = true;
      this.scrapeFilter = this.ctx.createBiquadFilter();
      this.scrapeFilter.type = 'bandpass';
      this.scrapeFilter.frequency.value = 1450;
      this.scrapeFilter.Q.value = 0.9;
      this.scrapeGain = this.ctx.createGain();
      this.scrapeGain.gain.value = 0;
      this.scrapeSource.connect(this.scrapeFilter);
      this.scrapeFilter.connect(this.scrapeGain);
      this.scrapeGain.connect(this.masterGain);
      this.scrapeSource.start();

      // Drift whoosh loop
      this.driftSource = this.ctx.createBufferSource();
      this.driftSource.buffer = this.noiseBuffer;
      this.driftSource.loop = true;
      this.driftFilter = this.ctx.createBiquadFilter();
      this.driftFilter.type = 'bandpass';
      this.driftFilter.frequency.value = 620;
      this.driftFilter.Q.value = 2.0;
      this.driftGain = this.ctx.createGain();
      this.driftGain.gain.value = 0;
      this.driftSource.connect(this.driftFilter);
      this.driftFilter.connect(this.driftGain);
      this.driftGain.connect(this.masterGain);
      this.driftSource.start();

      this.unlocked = true;
    } catch {
      // Audio unavailable
    }
  }

  public updateContinuous(
    active: boolean,
    speedNorm: number,
    plowIntensity: number,
    isDrifting: boolean,
    isBoosting: boolean
  ): void {
    if (!this.ctx || !this.unlocked) return;
    const t = this.ctx.currentTime;

    if (!active) {
      this.engineGain?.gain.setTargetAtTime(0, t, 0.08);
      this.scrapeGain?.gain.setTargetAtTime(0, t, 0.06);
      this.driftGain?.gain.setTargetAtTime(0, t, 0.06);
      return;
    }

    const s = Math.max(0, Math.min(1.4, speedNorm));
    if (this.engineOsc && this.engineFilter && this.engineGain) {
      this.engineOsc.frequency.setTargetAtTime(48 + s * 64 + (isBoosting ? 24 : 0), t, 0.06);
      this.engineFilter.frequency.setTargetAtTime(160 + s * 220 + (isBoosting ? 180 : 0), t, 0.06);
      this.engineGain.gain.setTargetAtTime(0.035 + s * 0.045 + (isBoosting ? 0.025 : 0), t, 0.06);
    }

    if (this.scrapeGain && this.scrapeFilter) {
      const p = Math.max(0, Math.min(1, plowIntensity));
      this.scrapeFilter.frequency.setTargetAtTime(1100 + s * 950, t, 0.05);
      this.scrapeGain.gain.setTargetAtTime(p * 0.24, t, 0.04);
    }

    if (this.driftGain && this.driftFilter) {
      const dg = isDrifting ? 0.14 : isBoosting ? 0.11 : 0;
      this.driftFilter.frequency.setTargetAtTime(isBoosting ? 900 : 540 + s * 420, t, 0.06);
      this.driftGain.gain.setTargetAtTime(dg, t, 0.05);
    }
  }

  public playComboTick(multiplier: number): void {
    if (!this.ctx || !this.unlocked || this.muted) return;
    const t = this.ctx.currentTime;
    const note = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, multiplier - 2))];
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(note, t);
    osc.frequency.exponentialRampToValueAtTime(note * 1.03, t + 0.11);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  public playComboBank(multiplier: number): void {
    if (!this.ctx || !this.unlocked || this.muted) return;
    const t = this.ctx.currentTime;
    const count = Math.min(4, 2 + Math.floor(multiplier / 2));
    for (let i = 0; i < count; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const delay = i * 0.055;
      const freq = PENTATONIC[Math.min(PENTATONIC.length - 1, i * 2)];
      osc.type = i === count - 1 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t + delay);
      gain.gain.setValueAtTime(0.001, t + delay);
      gain.gain.linearRampToValueAtTime(0.18, t + delay + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.34);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t + delay);
      osc.stop(t + delay + 0.36);
    }
  }

  public playBump(intensity = 0.5, soft = false): void {
    if (!this.ctx || !this.unlocked || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const startFreq = soft ? 150 + Math.random() * 25 : 105 + Math.random() * 20;
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    const vol = Math.min(0.28, 0.1 + intensity * 0.18);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  public playPurchase(): void {
    if (!this.ctx || !this.unlocked || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [659.25, 880, 1174.66];
    notes.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const start = t + i * 0.06;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.18, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playDayClear(): void {
    if (!this.ctx || !this.unlocked || this.muted) return;
    const t = this.ctx.currentTime;
    const melody = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.11, 0.22, 0.34, 0.52, 0.64];
    melody.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const st = t + times[i];
      osc.type = i === melody.length - 1 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, st);
      gain.gain.setValueAtTime(0.001, st);
      gain.gain.linearRampToValueAtTime(0.2, st + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, st + (i === melody.length - 1 ? 0.55 : 0.24));
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(st);
      osc.stop(st + 0.58);
    });
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.scrapeSource?.stop();
      this.driftSource?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.unlocked = false;
  }
}
