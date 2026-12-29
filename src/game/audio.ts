// Procedural Web Audio sound engine for Algiers 16 (zero external audio files)
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenPhase = 0;
  public muted = false;

  public unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.32;
    this.masterGain.connect(this.ctx.destination);

    // Continuous engine hum (two detuned oscillators through lowpass)
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineGain.connect(filter);
    filter.connect(this.masterGain);

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    this.engineOsc.connect(this.engineGain);
    this.engineOsc.start();

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 110;
    this.engineOsc2.connect(this.engineGain);
    this.engineOsc2.start();

    // Police siren
    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenGain.connect(this.masterGain);

    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = 'square';
    this.sirenOsc.frequency.value = 640;
    const sFilter = this.ctx.createBiquadFilter();
    sFilter.type = 'lowpass';
    sFilter.frequency.value = 1100;
    this.sirenOsc.connect(sFilter);
    sFilter.connect(this.sirenGain);
    this.sirenOsc.start();
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.32, this.ctx.currentTime, 0.05);
    }
  }

  public updateLoops(dt: number, inVehicle: boolean, speedRatio: number, isBike: boolean, sirenIntensity: number) {
    if (!this.ctx || !this.engineOsc || !this.engineOsc2 || !this.engineGain || !this.sirenOsc || !this.sirenGain) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1.2, speedRatio));
    if (inVehicle) {
      const base = isBike ? 64 : 46;
      const freq = base + clamped * (isBike ? 155 : 95);
      this.engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
      this.engineOsc2.frequency.setTargetAtTime(freq * (isBike ? 1.98 : 1.5), now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.08 + clamped * 0.14, now, 0.08);
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.1);
    }

    if (sirenIntensity > 0.02) {
      this.sirenPhase += dt * 4.2;
      const pitch = 680 + Math.sin(this.sirenPhase) * 260;
      this.sirenOsc.frequency.setTargetAtTime(pitch, now, 0.03);
      this.sirenGain.gain.setTargetAtTime(0.08 * Math.min(1, sirenIntensity), now, 0.08);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.1);
    }
  }

  private playTone(freq: number, dur: number, type: OscillatorType, vol = 0.25, endFreq?: number) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playHorn() {
    this.playTone(390, 0.24, 'sawtooth', 0.14);
    this.playTone(490, 0.24, 'sawtooth', 0.12);
  }

  public playCash() {
    this.playTone(880, 0.08, 'sine', 0.18);
    setTimeout(() => this.playTone(1174, 0.14, 'sine', 0.2), 70);
  }

  public playEat() {
    this.playTone(320, 0.07, 'triangle', 0.16, 180);
    setTimeout(() => this.playTone(420, 0.06, 'triangle', 0.14, 240), 90);
  }

  public playKnifeFlick() {
    this.playTone(1650, 0.07, 'triangle', 0.16, 620);
    setTimeout(() => this.playTone(2300, 0.05, 'sine', 0.1, 1400), 40);
  }

  public playCrash() {
    this.playTone(135, 0.28, 'sawtooth', 0.28, 42);
  }

  public playLove() {
    this.playTone(523, 0.12, 'sine', 0.15);
    setTimeout(() => this.playTone(659, 0.12, 'sine', 0.15), 90);
    setTimeout(() => this.playTone(784, 0.22, 'sine', 0.18), 180);
  }

  public playSwitch() {
    this.playTone(440, 0.08, 'sine', 0.12, 740);
  }

  public playBusted() {
    this.playTone(320, 0.25, 'sawtooth', 0.2, 160);
    setTimeout(() => this.playTone(210, 0.45, 'sawtooth', 0.22, 110), 220);
  }

  public dispose() {
    try {
      this.engineOsc?.stop();
      this.engineOsc2?.stop();
      this.sirenOsc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore teardown errors
    }
    this.ctx = null;
  }
}
