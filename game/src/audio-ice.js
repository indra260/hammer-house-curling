// Synthesised rink sound: stone rumble that tracks speed, broom swish while
// sweeping, granite clack on contact, and a soft crowd swell when an end
// scores. Everything is WebAudio generated — no files, no network.

export class IceAudio {
  constructor() {
    this.ctx = null;
    this.rumbleGain = null;
    this.swishGain = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const noise = this.noiseSource();
    const rumbleFilter = this.ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 240;
    this.rumbleGain = this.ctx.createGain();
    this.rumbleGain.gain.value = 0;
    noise.connect(rumbleFilter).connect(this.rumbleGain).connect(this.ctx.destination);
    noise.start();
    const swish = this.noiseSource();
    const swishFilter = this.ctx.createBiquadFilter();
    swishFilter.type = 'bandpass';
    swishFilter.frequency.value = 2600;
    swishFilter.Q.value = 0.7;
    this.swishGain = this.ctx.createGain();
    this.swishGain.gain.value = 0;
    swish.connect(swishFilter).connect(this.swishGain).connect(this.ctx.destination);
    swish.start();
  }

  noiseSource() {
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04; // brownish: ice, not static
      data[i] = last * 3.2;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    return src;
  }

  // Called every frame while a stone runs: rumble follows speed, swish
  // follows brush pressure. Both ease to silence when the stone rests.
  updateSlide(speed, sweeping) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const rumble = Math.min(0.24, speed * 0.022);
    this.rumbleGain.gain.setTargetAtTime(rumble, t, 0.08);
    this.swishGain.gain.setTargetAtTime(sweeping * 0.11, t, 0.05);
  }

  clack(impact) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1900 + Math.random() * 500, t);
    osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
    const gain = this.ctx.createGain();
    const level = Math.min(0.3, 0.05 + impact * 0.045);
    gain.gain.setValueAtTime(level, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  release() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.18);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  crowdSwell(points) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.noiseSource();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.05 + points * 0.03, t + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 1.7);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx && this.muted) {
      this.rumbleGain.gain.value = 0;
      this.swishGain.gain.value = 0;
    }
    return this.muted;
  }
}
