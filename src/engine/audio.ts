/** Tiny synthesised sound effects (no audio files). The context starts on the first user gesture. */
export class Sfx {
  private ctx: AudioContext | null = null;
  muted = false;

  unlock(): void {
    if (!this.ctx) this.ctx = new AudioContext();
    void this.ctx.resume();
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'square', volume = 0.06, slideTo?: number) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + duration);
  }

  paddle = () => this.tone(330, 0.07, 'triangle', 0.08);
  wall = () => this.tone(220, 0.04, 'triangle', 0.04);
  brick = (pitch: number) => this.tone(440 + pitch * 60, 0.06, 'square', 0.05);
  steel = () => this.tone(150, 0.08, 'sawtooth', 0.04);
  power = () => this.tone(520, 0.25, 'sine', 0.08, 1040);
  lose = () => this.tone(300, 0.5, 'sawtooth', 0.06, 60);
  win = () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 'triangle', 0.08), i * 110));
}
