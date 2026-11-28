export class GameAudio {
  private context: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private muted = false;

  unlock(): void {
    const context = this.optionalContext();
    if (context !== null && context.state === "suspended") {
      void context.resume();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  shot(step: number): void {
    this.tone("triangle", 660 + step * 55, 480 + step * 35, 0.075, 0.05);
  }

  playDestroy(): void {
    this.tone("sawtooth", 440, 90, 0.26, 0.055);
    this.burst(0.18, 0.05);
  }

  typo(): void {
    this.tone("square", 190, 140, 0.09, 0.025);
  }

  collision(): void {
    this.tone("sine", 220, 55, 0.42, 0.085);
    this.burst(0.3, 0.04);
  }

  // Audio is optional: an unavailable WebAudio context degrades every effect to a silent no-op so play never breaks.
  private optionalContext(): AudioContext | null {
    if (this.context !== null) return this.context;
    try {
      const context = new AudioContext();
      const buffer = context.createBuffer(1, Math.floor(context.sampleRate * 0.4), context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let index = 0; index < samples.length; index += 1) {
        samples[index] = Math.random() * 2 - 1;
      }
      this.noise = buffer;
      this.context = context;
      return context;
    } catch {
      return null;
    }
  }

  private tone(type: OscillatorType, from: number, to: number, duration: number, volume: number): void {
    if (this.muted) return;
    const context = this.optionalContext();
    if (context === null) return;

    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(to, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.01);
  }

  private burst(duration: number, volume: number): void {
    if (this.muted) return;
    const context = this.optionalContext();
    if (context === null || this.noise === null) return;

    const now = context.currentTime;
    const source = context.createBufferSource();
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    source.buffer = this.noise;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(300, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    source.start(now);
    source.stop(now + duration);
  }
}
