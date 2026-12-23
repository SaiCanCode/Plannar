/**
 * Per-theme ambient sound.
 *
 * Selecting the Dune theme starts a slow desert soundscape — deep sub drones,
 * wind over sand, sparse oud-like melody and the occasional low drum — inspired
 * by the 2021/2024 Dune films. Everything is synthesised live with the Web
 * Audio API: PLANNAR never ships or streams the copyrighted Hans Zimmer
 * soundtrack. The ambience is opt-out in Settings and is automatically paused
 * during reading focus sessions.
 */

type ThemeSoundKind = "off" | "dune";

const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

class ThemeAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timers: number[] = [];
  private kind: ThemeSoundKind = "off";
  private theme: string | null = null;
  private enabled = true;
  private suppressed = false;
  private gestureBound = false;

  private visibilityHandler = () => {
    const ctx = this.ctx;
    if (!ctx || ctx.state === "closed") return;
    if (document.hidden) {
      void ctx.suspend().catch(() => {});
    } else if (this.kind !== "off") {
      void ctx.resume().catch(() => {});
    }
  };

  get current(): ThemeSoundKind {
    return this.kind;
  }

  /** Reflected on <html data-theme-audio="dune"> so tests can observe the state. */
  private mark() {
    if (typeof document === "undefined") return;
    if (this.kind === "off") delete document.documentElement.dataset.themeAudio;
    else document.documentElement.dataset.themeAudio = this.kind;
  }

  /** Called by ThemeInitializer whenever the active theme changes. */
  setTheme(themeId: string | null) {
    this.theme = themeId;
    this.ensure();
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    this.ensure();
  }

  /** Reading focus silences everything so the focus soundscape stays alone. */
  setSuppressed(on: boolean) {
    this.suppressed = on;
    this.ensure();
  }

  private ensure() {
    const want = this.theme === "dune" && this.enabled && !this.suppressed;
    if (want && this.kind === "off") this.start();
    else if (!want && this.kind !== "off") this.stop();
  }

  private start() {
    this.stop();
    const Ctor = getAudioContextCtor();
    if (!Ctor) return;
    let ctx: AudioContext;
    try {
      ctx = new Ctor();
    } catch {
      return;
    }
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
      // Autoplay policies block audio before a user gesture; resume on the
      // first interaction so a reloaded page on the Dune theme still chimes in.
      this.primeGesture(ctx);
    }
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.26, ctx.currentTime + 2.6);
    master.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    this.kind = "dune";
    this.mark();

    try {
      this.buildDune(ctx, master);
    } catch {
      // If building failed (unsupported node type), fail quietly.
    }
    this.bindVisibility();
  }

  private primeGesture(ctx: AudioContext) {
    if (this.gestureBound) return;
    this.gestureBound = true;
    const resume = () => {
      this.gestureBound = false;
      if (this.ctx === ctx && ctx.state === "suspended") void ctx.resume().catch(() => {});
    };
    window.addEventListener("pointerdown", resume, { once: true });
    window.addEventListener("keydown", resume, { once: true });
    window.addEventListener("touchstart", resume, { once: true, passive: true });
  }

  stop() {
    const ctx = this.ctx;
    const master = this.master;
    this.clearTimers();
    this.unbindVisibility();
    this.ctx = null;
    this.master = null;
    this.kind = "off";
    this.mark();
    if (!ctx) return;
    if (master) {
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      } catch {
        // ignore
      }
    }
    window.setTimeout(() => {
      try {
        master?.disconnect();
      } catch {
        // ignore
      }
      try {
        void ctx.close().catch(() => {});
      } catch {
        // ignore
      }
    }, 620);
  }

  /* ---------------------------------------------------------------- */

  private every(ms: number, fn: () => void) {
    const id = window.setInterval(() => {
      if (!this.ctx || this.ctx.state === "closed") return;
      try {
        fn();
      } catch {
        // ignore a single failed layer
      }
    }, ms);
    this.timers.push(id);
  }

  private clearTimers() {
    for (const id of this.timers) window.clearInterval(id);
    this.timers = [];
  }

  private bindVisibility() {
    if (typeof document === "undefined") return;
    document.addEventListener("visibilitychange", this.visibilityHandler);
  }

  private unbindVisibility() {
    if (typeof document === "undefined") return;
    document.removeEventListener("visibilitychange", this.visibilityHandler);
  }

  private noiseBuffer(ctx: AudioContext, kind: "white" | "brown"): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    if (kind === "white") {
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    } else {
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      }
    }
    return buffer;
  }

  private loopNoise(
    ctx: AudioContext,
    out: AudioNode,
    kind: "white" | "brown",
    filterType: BiquadFilterType,
    frequency: number,
    q: number,
    level: number
  ): GainNode {
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer(ctx, kind);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = level;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    source.start();
    return gain;
  }

  private addLfo(ctx: AudioContext, target: AudioParam, frequency: number, depth: number) {
    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = frequency;
    const amount = ctx.createGain();
    amount.gain.value = depth;
    lfo.connect(amount);
    amount.connect(target);
    lfo.start();
  }

  /* ---------------------------------------------------------------- */
  /* The Dune soundscape                                              */
  /* ---------------------------------------------------------------- */

  private buildDune(ctx: AudioContext, out: GainNode) {
    /* 1. The sub drone — the deep voice under the sand. */
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 170;
    droneFilter.Q.value = 0.4;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.9;
    droneFilter.connect(droneGain);
    droneGain.connect(out);
    this.addLfo(ctx, droneGain.gain, 0.045, 0.18);
    for (const [midi, detune, level] of [
      [38, 0, 0.11], // D1
      [38, 6, 0.07],
      [45, -4, 0.06], // A1
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = midiToFreq(midi);
      osc.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = level;
      osc.connect(g);
      g.connect(droneFilter);
      osc.start();
    }

    /* 2. Wind over sand. */
    const wind = this.loopNoise(ctx, out, "brown", "lowpass", 480, 0.4, 0.075);
    this.addLfo(ctx, wind.gain, 0.03, 0.045);
    const shimmer = this.loopNoise(ctx, out, "white", "bandpass", 1500, 0.5, 0.016);
    this.addLfo(ctx, shimmer.gain, 0.07, 0.01);

    /* 3. Throat-singing overtone. */
    const throat = ctx.createOscillator();
    throat.type = "sawtooth";
    throat.frequency.value = midiToFreq(50); // D2
    const throatFilter = ctx.createBiquadFilter();
    throatFilter.type = "lowpass";
    throatFilter.frequency.value = 420;
    throatFilter.Q.value = 3.5;
    const throatGain = ctx.createGain();
    throatGain.gain.value = 0.016;
    this.addLfo(ctx, throatFilter.frequency, 0.09, 90);
    throat.connect(throatFilter);
    throatFilter.connect(throatGain);
    throatGain.connect(out);
    throat.start();

    /* 4. Slow oud-like melody from the Hijaz mode on D. */
    const scale = [62, 63, 66, 67, 69, 70, 72, 74]; // D Eb F# G A Bb C D
    const melodyNote = (freq: number, at: number, level: number) => {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, at);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.2;
      const lfoAmt = ctx.createGain();
      lfoAmt.gain.value = freq * 0.006;
      lfo.connect(lfoAmt);
      lfoAmt.connect(osc.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(level, at + 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 3.4);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1900;
      osc.connect(filter);
      filter.connect(g);
      g.connect(out);
      osc.start(at);
      osc.stop(at + 3.5);
      lfo.start(at);
      lfo.stop(at + 3.5);
    };
    this.every(9000 + Math.random() * 5000, () => {
      const startIdx = Math.floor(Math.random() * 4);
      const count = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        const midi = scale[Math.min(scale.length - 1, startIdx + i)];
        melodyNote(midiToFreq(midi), ctx.currentTime + i * (1.2 + Math.random() * 0.8), 0.035);
      }
    });

    /* 5. Deep drum heartbeat. */
    const drum = (at: number, level: number) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(64, at);
      osc.frequency.exponentialRampToValueAtTime(36, at + 0.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(level, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
      osc.connect(g);
      g.connect(out);
      osc.start(at);
      osc.stop(at + 1.2);
    };
    this.every(7600, () => {
      if (Math.random() > 0.75) return;
      const at = ctx.currentTime;
      drum(at, 0.09);
      if (Math.random() < 0.35) drum(at + 0.42, 0.05);
    });

    /* 6. Cinematic choir swell. */
    const swell = () => {
      const t = ctx.currentTime;
      const dur = 16;
      for (const [i, midi] of [50, 57, 62, 65, 69].entries()) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = midiToFreq(midi);
        osc.detune.value = Math.random() * 8 - 4;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.014, t + 5 + i * 0.4);
        g.gain.setValueAtTime(0.014, t + dur - 6);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 780;
        osc.connect(g);
        g.connect(filter);
        filter.connect(out);
        osc.start(t);
        osc.stop(t + dur + 0.2);
      }
    };
    swell();
    this.every(26000, swell);
  }
}

export const themeAudio = new ThemeAudioEngine();
