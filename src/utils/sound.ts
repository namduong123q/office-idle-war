class SoundManager {
  private ctx: AudioContext | null = null;
  public enabled = true;
  public sfxVolume = 0.8;
  public musicVolume = 0; // tắt mặc định; App đặt lại theo state.musicVolume

  // --- Background music: soft looping chord pad (C – Am – F – G) ---
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicOn = false;

  private ensureMusicGraph(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.musicGain) {
      this.musicGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private applyMusicGain() {
    if (!this.musicGain || !this.ctx) return;
    const target = this.enabled && this.musicOn ? Math.max(0, this.musicVolume) * 0.16 : 0;
    this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
  }

  private playChord(freqs: number[], duration: number) {
    const ctx = this.ensureMusicGraph();
    if (!ctx || !this.musicGain) return;
    const now = ctx.currentTime;
    for (const freq of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.5, now + 0.6);
      gain.gain.setValueAtTime(0.5, now + duration - 0.8);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + duration + 0.1);
    }
  }

  startMusic() {
    if (this.musicOn) return;
    this.musicOn = true;
    const CHORDS: number[][] = [
      [261.6, 329.6, 392.0], // C
      [220.0, 261.6, 329.6], // Am
      [174.6, 220.0, 261.6], // F
      [196.0, 246.9, 293.7], // G
    ];
    const CHORD_SEC = 3.2;
    const tick = () => {
      if (!this.musicOn) return;
      this.playChord(CHORDS[this.musicStep % CHORDS.length], CHORD_SEC + 0.4);
      this.musicStep += 1;
    };
    tick();
    this.musicTimer = window.setInterval(tick, CHORD_SEC * 1000);
    this.applyMusicGain();
  }

  stopMusic() {
    this.musicOn = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.applyMusicGain();
  }

  setMusicVolume(v: number) {
    this.musicVolume = v;
    this.applyMusicGain();
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    this.applyMusicGain();
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || this.sfxVolume <= 0.01) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const scaledVol = Math.max(0.001, volume * this.sfxVolume);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(scaledVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  click() {
    this.playTone(520, 0.06, 'triangle', 0.06, 380);
  }

  coin() {
    this.playTone(880, 0.09, 'sine', 0.07, 1320);
    setTimeout(() => this.playTone(1320, 0.12, 'sine', 0.06, 1760), 60);
  }

  place() {
    this.playTone(300, 0.08, 'square', 0.04, 480);
  }

  hit() {
    this.playTone(190, 0.05, 'triangle', 0.04, 110);
  }

  skill() {
    this.playTone(440, 0.16, 'sawtooth', 0.05, 880);
  }

  victory() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.18, 'triangle', 0.07), idx * 90);
    });
  }

  defeat() {
    const notes = [392, 349, 311, 261];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.2, 'sawtooth', 0.05), idx * 110);
    });
  }
}

export const sfx = new SoundManager();
