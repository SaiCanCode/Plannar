/**
 * Per-theme generative soundscapes.
 *
 * Every theme preset gets its own ambient scene, synthesised live with the Web
 * Audio API. Nothing is shipped or streamed — each sound is built from
 * oscillators, filtered noise and slow melodies so the app stays small and
 * every theme has a distinct atmosphere:
 *
 *   Paper    — Paper Lanterns      (felt piano, warm strings, turning pages)
 *   Slate    — Blue Hour           (cool glass keys, water drops, airy pad)
 *   Sage     — Jade Tea Garden     (koto plucks, wind chimes, water, breeze)
 *   Dune     — Dune Ambience       (the original desert soundscape)
 *   Night    — Moonlit Lullaby     (soft pad, crickets, twinkling bells)
 *   Sakura   — Blossom Breeze      (flowing koto, chimes, spring wind)
 *   Neon     — Neon Pulse          (synthwave arpeggio, octave bass, hats)
 *   Forest   — Woodland Morning    (birdsong, stream, leaves, marimba)
 *   Lavender — Lavender Music Box  (celesta arpeggio, airy pad, sparkles)
 *
 * Picking a theme starts its sound automatically. Sound is opt-out in Settings
 * and pauses automatically during reading focus.
 */

export const THEME_SOUND_IDS = [
  "paper",
  "slate",
  "sage",
  "dune",
  "night",
  "sakura",
  "neon",
  "forest",
  "lavender",
] as const;

export type ThemeSoundId = (typeof THEME_SOUND_IDS)[number];
export type ThemeSoundKind = "off" | ThemeSoundId;

export interface ThemeSoundInfo {
  name: string;
  blurb: string;
}

export const THEME_SOUND_INFO: Record<ThemeSoundId, ThemeSoundInfo> = {
  paper: {
    name: "Paper Lanterns",
    blurb: "Felt piano, warm strings and the hush of turning pages.",
  },
  slate: {
    name: "Blue Hour",
    blurb: "Cool glass keys, rising water drops and a clear night pad.",
  },
  sage: {
    name: "Jade Tea Garden",
    blurb: "Koto plucks, bamboo wind chimes and a slow garden breeze.",
  },
  dune: {
    name: "Dune Ambience",
    blurb: "Low desert drones, wind over sand, an oud-like melody and a distant drum.",
  },
  night: {
    name: "Moonlit Lullaby",
    blurb: "A warm night pad, distant crickets and twinkling celesta notes.",
  },
  sakura: {
    name: "Blossom Breeze",
    blurb: "Flowing koto phrases, glass chimes and a soft spring wind.",
  },
  neon: {
    name: "Neon Pulse",
    blurb: "A glowing synthwave arpeggio, octave bass pulse and crisp hats.",
  },
  forest: {
    name: "Woodland Morning",
    blurb: "Birdsong, a bubbling stream, rustling leaves and warm marimba.",
  },
  lavender: {
    name: "Lavender Music Box",
    blurb: "A dreamy celesta music box, airy pad and rising sparkles.",
  },
};

export function isThemeSoundId(id: string | null | undefined): id is ThemeSoundId {
  return !!id && (THEME_SOUND_IDS as readonly string[]).includes(id);
}

const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pickOne = <T,>(list: readonly T[]): T =>
  list[Math.min(list.length - 1, Math.floor(Math.random() * list.length))];

const MASTER_LEVEL: Record<ThemeSoundId, number> = {
  paper: 0.26,
  slate: 0.26,
  sage: 0.26,
  dune: 0.26,
  night: 0.26,
  sakura: 0.25,
  neon: 0.2,
  forest: 0.26,
  lavender: 0.26,
};

const FADE_IN: Record<ThemeSoundId, number> = {
  paper: 2.8,
  slate: 2.6,
  sage: 2.8,
  dune: 2.6,
  night: 3.2,
  sakura: 2.6,
  neon: 1.6,
  forest: 2.8,
  lavender: 2.8,
};

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

interface ToneOptions {
  freq: number;
  at?: number;
  attack?: number;
  decay: number;
  level: number;
  type?: OscillatorType;
  freqEnd?: number;
  filter?: number;
  filterType?: BiquadFilterType;
  q?: number;
  pan?: number;
  detune?: number;
  hold?: number;
}

interface NoiseBurstOptions {
  at?: number;
  dur: number;
  level: number;
  filter: number;
  filterType?: BiquadFilterType;
  q?: number;
  pan?: number;
}

class ThemeAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timers: number[] = [];
  private noise: { ctx: AudioContext; white: AudioBuffer; brown: AudioBuffer } | null = null;
  private kind: ThemeSoundKind = "off";
  private theme: string | null = null;
  private enabled = true;
  private suppressed = false;
  private gestureCleanup: (() => void) | null = null;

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

  /** Reflected on <html data-theme-audio="<theme>"> so tests can observe the state. */
  private mark() {
    if (typeof document === "undefined") return;
    if (this.kind === "off") delete document.documentElement.dataset.themeAudio;
    else document.documentElement.dataset.themeAudio = this.kind;
  }

  /** Called whenever the active theme changes. */
  setTheme(themeId: string | null) {
    this.theme = themeId;
    this.ensure();
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    this.ensure();
  }

  /** Reading focus silences the page soundscape so the focus audio stays alone. */
  setSuppressed(on: boolean) {
    this.suppressed = on;
    this.ensure();
  }

  private wanted(): ThemeSoundId | null {
    if (!this.enabled || this.suppressed) return null;
    return isThemeSoundId(this.theme) ? this.theme : null;
  }

  private ensure() {
    const want = this.wanted();
    if (!want) {
      if (this.kind !== "off") this.stop();
      return;
    }
    if (this.kind === want) return;
    this.start(want);
  }

  private start(theme: ThemeSoundId) {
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
      // Autoplay policies can block audio before a user gesture. Resume on the
      // first interaction so a reloaded page still eases into its theme sound.
      this.primeGesture(ctx);
    }
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(MASTER_LEVEL[theme], ctx.currentTime + FADE_IN[theme]);
    master.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    this.kind = theme;
    this.mark();

    try {
      switch (theme) {
        case "paper":
          this.buildPaper(ctx, master);
          break;
        case "slate":
          this.buildSlate(ctx, master);
          break;
        case "sage":
          this.buildSage(ctx, master);
          break;
        case "dune":
          this.buildDune(ctx, master);
          break;
        case "night":
          this.buildNight(ctx, master);
          break;
        case "sakura":
          this.buildSakura(ctx, master);
          break;
        case "neon":
          this.buildNeon(ctx, master);
          break;
        case "forest":
          this.buildForest(ctx, master);
          break;
        case "lavender":
          this.buildLavender(ctx, master);
          break;
      }
    } catch {
      // If building failed (unsupported node type), fail quietly.
    }
    this.bindVisibility();
  }

  private primeGesture(ctx: AudioContext) {
    if (this.gestureCleanup) return;
    const resume = () => {
      this.clearGesture();
      if (this.ctx === ctx && ctx.state === "suspended") void ctx.resume().catch(() => {});
    };
    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "touchstart"];
    for (const event of events) {
      window.addEventListener(event, resume, { once: true, passive: true });
    }
    this.gestureCleanup = () => {
      for (const event of events) window.removeEventListener(event, resume);
    };
  }

  private clearGesture() {
    this.gestureCleanup?.();
    this.gestureCleanup = null;
  }

  stop() {
    const ctx = this.ctx;
    const master = this.master;
    this.clearTimers();
    this.clearGesture();
    this.unbindVisibility();
    this.ctx = null;
    this.master = null;
    this.noise = null;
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
  /* Shared synthesis helpers                                          */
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

  private getNoise(ctx: AudioContext, kind: "white" | "brown"): AudioBuffer {
    if (!this.noise || this.noise.ctx !== ctx) {
      const length = Math.floor(ctx.sampleRate * 2);
      const white = ctx.createBuffer(1, length, ctx.sampleRate);
      const whiteData = white.getChannelData(0);
      for (let i = 0; i < length; i++) whiteData[i] = Math.random() * 2 - 1;
      const brown = ctx.createBuffer(1, length, ctx.sampleRate);
      const brownData = brown.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        brownData[i] = last * 3.5;
      }
      this.noise = { ctx, white, brown };
    }
    return this.noise[kind];
  }

  private output(ctx: AudioContext, dest: AudioNode, pan?: number): AudioNode {
    if (!pan || typeof ctx.createStereoPanner !== "function") return dest;
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(dest);
    return panner;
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
    source.buffer = this.getNoise(ctx, kind);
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

  /** One enveloped oscillator note, optionally filtered and panned. */
  private tone(ctx: AudioContext, dest: AudioNode, opts: ToneOptions) {
    const at = Math.max(ctx.currentTime, opts.at ?? ctx.currentTime);
    const attack = Math.max(0.004, opts.attack ?? 0.01);
    const hold = opts.hold ?? 0;
    const decay = Math.max(0.03, opts.decay);
    const end = at + attack + hold + decay;
    const level = Math.max(0.0001, opts.level);
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? "sine";
    osc.frequency.setValueAtTime(Math.max(20, opts.freq), at);
    if (opts.freqEnd && opts.freqEnd > 0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), end);
    }
    if (opts.detune) osc.detune.value = opts.detune;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(level, at + attack);
    if (hold > 0) gain.gain.setValueAtTime(level, at + attack + hold);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    if (opts.filter) {
      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType ?? "lowpass";
      filter.frequency.value = opts.filter;
      filter.Q.value = opts.q ?? 0.6;
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(this.output(ctx, dest, opts.pan));
    osc.start(at);
    osc.stop(end + 0.06);
  }

  /** Short band-limited noise hit (page turn, hat, snare, chime air). */
  private noiseBurst(ctx: AudioContext, dest: AudioNode, opts: NoiseBurstOptions) {
    const at = Math.max(ctx.currentTime, opts.at ?? ctx.currentTime);
    const level = Math.max(0.0001, opts.level);
    const source = ctx.createBufferSource();
    source.buffer = this.getNoise(ctx, "white");
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? "bandpass";
    filter.frequency.value = opts.filter;
    filter.Q.value = opts.q ?? 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.02, opts.dur));
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.output(ctx, dest, opts.pan));
    source.start(at, Math.random() * 1.2);
    source.stop(at + opts.dur + 0.06);
  }

  /** Slow-attack sustained pad chord. */
  private pad(
    ctx: AudioContext,
    dest: AudioNode,
    notes: readonly number[],
    level: number,
    cutoff: number,
    opts: {
      type?: OscillatorType;
      attack?: number;
      detune?: number;
      pan?: number;
    } = {}
  ) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    filter.Q.value = 0.4;
    const gain = ctx.createGain();
    const at = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(level, at + (opts.attack ?? 3.2));
    filter.connect(gain);
    gain.connect(this.output(ctx, dest, opts.pan));
    const spread = opts.detune ?? 4;
    const voiceLevel = 1 / Math.sqrt(Math.max(1, notes.length * 2));
    notes.forEach((midi, index) => {
      for (const detune of [-spread, spread]) {
        const osc = ctx.createOscillator();
        osc.type = opts.type ?? "sine";
        osc.frequency.value = midiToFreq(midi);
        osc.detune.value = detune + index * 1.1;
        const voice = ctx.createGain();
        voice.gain.value = voiceLevel;
        osc.connect(voice);
        voice.connect(filter);
        osc.start();
      }
    });
    this.addLfo(ctx, gain.gain, rand(0.045, 0.075), level * 0.14);
  }

  /** Soft plucked string: triangle body with a quiet sine octave. */
  private pluck(
    ctx: AudioContext,
    dest: AudioNode,
    midi: number,
    at: number,
    level: number,
    opts: {
      decay?: number;
      pan?: number;
      filter?: number;
      harmonic?: number;
    } = {}
  ) {
    const freq = midiToFreq(midi);
    this.tone(ctx, dest, {
      freq,
      at,
      attack: 0.004,
      decay: opts.decay ?? 2.1,
      level,
      type: "triangle",
      filter: opts.filter ?? 2100,
      q: 0.7,
      pan: opts.pan,
    });
    this.tone(ctx, dest, {
      freq: freq * 2,
      at,
      attack: 0.003,
      decay: (opts.decay ?? 2.1) * 0.45,
      level: level * (opts.harmonic ?? 0.26),
      type: "sine",
      pan: opts.pan,
    });
  }

  /* ---------------------------------------------------------------- */
  /* Soundscapes                                                       */
  /* ---------------------------------------------------------------- */

  private buildPaper(ctx: AudioContext, out: GainNode) {
    this.pad(ctx, out, [48, 55, 64], 0.08, 820, {
      type: "triangle",
      attack: 4,
      detune: 4,
    });
    const rustle = this.loopNoise(ctx, out, "white", "bandpass", 3000, 0.7, 0.03);
    this.addLfo(ctx, rustle.gain, 0.08, 0.013);
    this.loopNoise(ctx, out, "brown", "lowpass", 420, 0.5, 0.024);

    const scale = [60, 62, 64, 67, 69, 72, 74, 76, 79];
    const bass = [36, 38, 41, 43];
    const phrase = () => {
      const t0 = ctx.currentTime + 0.35;
      const start = Math.floor(rand(0, 4));
      const count = 3 + Math.floor(rand(0, 3));
      const root = pickOne(bass);
      this.tone(ctx, out, {
        freq: midiToFreq(root),
        at: t0,
        attack: 0.02,
        decay: 4.2,
        level: 0.095,
        type: "sine",
        filter: 700,
        pan: -0.15,
      });
      for (let i = 0; i < count; i++) {
        const midi = scale[Math.min(scale.length - 1, start + i)];
        const at = t0 + 0.2 + i * rand(0.52, 0.74);
        const pan = (midi - 68) / 24;
        // Felt piano: a soft triangle body with an airy octave above.
        this.tone(ctx, out, {
          freq: midiToFreq(midi),
          at,
          attack: 0.012,
          decay: rand(2.4, 3.2),
          level: 0.1,
          type: "triangle",
          filter: 1500,
          pan,
        });
        this.tone(ctx, out, {
          freq: midiToFreq(midi + 12),
          at,
          attack: 0.008,
          decay: 1.4,
          level: 0.026,
          type: "sine",
          pan: -pan,
        });
      }
    };
    phrase();
    this.every(10500, phrase);

    // The occasional page turn.
    this.every(15500, () => {
      if (Math.random() > 0.7) return;
      const at = ctx.currentTime + 0.2;
      const pan = rand(-0.6, 0.6);
      this.noiseBurst(ctx, out, {
        at,
        dur: 0.5,
        level: 0.04,
        filter: 1800,
        filterType: "bandpass",
        q: 0.7,
        pan,
      });
      this.noiseBurst(ctx, out, {
        at: at + 0.36,
        dur: 0.3,
        level: 0.028,
        filter: 2600,
        filterType: "highpass",
        q: 0.5,
        pan: -pan,
      });
    });
  }

  private buildSlate(ctx: AudioContext, out: GainNode) {
    this.pad(ctx, out, [50, 57, 64, 69], 0.085, 900, {
      type: "sine",
      attack: 3.5,
      detune: 5,
    });
    const air = this.loopNoise(ctx, out, "white", "bandpass", 4200, 0.6, 0.02);
    this.addLfo(ctx, air.gain, 0.09, 0.008);
    this.loopNoise(ctx, out, "brown", "lowpass", 520, 0.5, 0.018);

    const scale = [69, 72, 74, 76, 79, 81, 84, 86];
    const bed = () => {
      const t0 = ctx.currentTime + 0.35;
      const start = Math.floor(rand(0, 4));
      const count = 3 + Math.floor(rand(0, 3));
      for (let i = 0; i < count; i++) {
        const midi = scale[Math.min(scale.length - 1, start + i)];
        const at = t0 + i * rand(0.42, 0.68);
        const pan = (midi - 78) / 18;
        this.tone(ctx, out, {
          freq: midiToFreq(midi),
          at,
          attack: 0.005,
          decay: 2.1,
          level: 0.075,
          type: "sine",
          pan,
        });
        this.tone(ctx, out, {
          freq: midiToFreq(midi + 12),
          at,
          attack: 0.004,
          decay: 1.1,
          level: 0.02,
          type: "triangle",
          pan: -pan,
        });
      }
    };
    bed();
    this.every(8400, bed);

    // Rising blue bubbles: soft upward sine blips.
    const drop = (delay = 0) => {
      const at = ctx.currentTime + delay + rand(0, 0.45);
      const base = rand(270, 540);
      const pan = rand(-0.7, 0.7);
      this.tone(ctx, out, {
        freq: base,
        freqEnd: base * 2.15,
        at,
        attack: 0.006,
        decay: 0.17,
        level: 0.06,
        type: "sine",
        pan,
      });
      if (Math.random() < 0.35) {
        this.tone(ctx, out, {
          freq: base * 1.32,
          freqEnd: base * 2.7,
          at: at + 0.13,
          attack: 0.006,
          decay: 0.13,
          level: 0.036,
          type: "sine",
          pan: -pan * 0.6,
        });
      }
    };
    drop(0.8);
    this.every(2100, () => {
      if (Math.random() < 0.75) drop();
    });
  }

  private buildSage(ctx: AudioContext, out: GainNode) {
    this.pad(ctx, out, [43, 50, 55, 62], 0.078, 760, {
      type: "sine",
      attack: 4,
      detune: 4,
    });
    const breeze = this.loopNoise(ctx, out, "brown", "lowpass", 500, 0.5, 0.045);
    this.addLfo(ctx, breeze.gain, 0.05, 0.018);
    const leaves = this.loopNoise(ctx, out, "white", "bandpass", 3600, 1.2, 0.014);
    this.addLfo(ctx, leaves.gain, 0.12, 0.007);

    const scale = [55, 57, 62, 64, 67, 69, 74, 76, 79, 81];
    const phrase = () => {
      const t0 = ctx.currentTime + 0.35;
      const start = Math.floor(rand(0, 3));
      const count = 3 + Math.floor(rand(0, 3));
      this.tone(ctx, out, {
        freq: midiToFreq(43),
        at: t0,
        attack: 0.02,
        decay: 3.4,
        level: 0.075,
        type: "sine",
        filter: 520,
        pan: -0.2,
      });
      for (let i = 0; i < count; i++) {
        const midi = scale[Math.min(scale.length - 1, start + i)];
        const at = t0 + 0.22 + i * rand(0.42, 0.64);
        this.pluck(ctx, out, midi, at, 0.092, {
          decay: 2.2,
          filter: 2050,
          pan: rand(-0.45, 0.45),
        });
      }
    };
    phrase();
    this.every(9200, phrase);

    // Bamboo wind chimes.
    const chimes = [84, 86, 88, 91, 93, 96];
    const chime = () => {
      const t0 = ctx.currentTime + rand(0.15, 0.6);
      const count = 1 + Math.floor(rand(0, 3));
      for (let i = 0; i < count; i++) {
        const midi = pickOne(chimes);
        const at = t0 + i * rand(0.25, 0.48);
        const pan = rand(-0.65, 0.65);
        this.tone(ctx, out, {
          freq: midiToFreq(midi),
          at,
          attack: 0.004,
          decay: rand(2.2, 3.2),
          level: 0.036,
          type: "sine",
          pan,
        });
        this.tone(ctx, out, {
          freq: midiToFreq(midi) * 2.01,
          at,
          attack: 0.003,
          decay: 1.1,
          level: 0.009,
          type: "sine",
          pan: -pan,
        });
      }
    };
    this.every(11200, () => {
      if (Math.random() < 0.82) chime();
    });

    // Shishi-odoshi water drop.
    this.every(3600, () => {
      if (Math.random() > 0.58) return;
      const base = rand(500, 760);
      this.tone(ctx, out, {
        freq: base,
        freqEnd: base * 1.9,
        at: ctx.currentTime + rand(0.1, 0.5),
        attack: 0.005,
        decay: 0.12,
        level: 0.05,
        type: "sine",
        pan: rand(-0.5, 0.5),
      });
    });
  }

  /* The original Dune soundscape — kept intact. */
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

  private buildNight(ctx: AudioContext, out: GainNode) {
    this.pad(ctx, out, [45, 52, 57, 64, 71], 0.072, 780, {
      type: "sine",
      attack: 4.5,
      detune: 4,
    });
    const air = this.loopNoise(ctx, out, "brown", "lowpass", 560, 0.5, 0.03);
    this.addLfo(ctx, air.gain, 0.04, 0.011);

    // Twinkling celesta stars over the minor add9 pad.
    const stars = [72, 76, 79, 83, 84, 88, 91];
    const twinkle = () => {
      const t0 = ctx.currentTime + rand(0.25, 0.8);
      const count = 1 + Math.floor(rand(0, 3));
      for (let i = 0; i < count; i++) {
        const midi = pickOne(stars);
        const at = t0 + i * rand(0.45, 0.95);
        const pan = rand(-0.7, 0.7);
        this.tone(ctx, out, {
          freq: midiToFreq(midi),
          at,
          attack: 0.006,
          decay: rand(2.2, 3.2),
          level: 0.06,
          type: "sine",
          pan,
        });
        this.tone(ctx, out, {
          freq: midiToFreq(midi + 12),
          at,
          attack: 0.004,
          decay: 1.2,
          level: 0.012,
          type: "sine",
          pan: -pan,
        });
      }
    };
    twinkle();
    this.every(5600, twinkle);

    // Distant crickets: little high pulses in warm summer air.
    const cricket = () => {
      const base = rand(3700, 4300);
      const pan = rand(-0.8, 0.8);
      const at = ctx.currentTime + rand(0.05, 0.35);
      const pulses = 2 + Math.floor(rand(0, 3));
      for (let i = 0; i < pulses; i++) {
        this.tone(ctx, out, {
          freq: base * (1 + i * 0.004),
          at: at + i * 0.075,
          attack: 0.008,
          decay: 0.028,
          level: 0.03,
          type: "sine",
          pan,
        });
      }
    };
    this.every(1900, () => {
      if (Math.random() < 0.72) cricket();
    });

    // An occasional slow shooting-star shimmer.
    this.every(13500, () => {
      if (Math.random() > 0.6) return;
      const t0 = ctx.currentTime + rand(0.2, 0.5);
      const notes = [91, 88, 86, 83];
      for (let i = 0; i < notes.length; i++) {
        this.tone(ctx, out, {
          freq: midiToFreq(notes[i]),
          at: t0 + i * 0.13,
          attack: 0.02,
          decay: 1.6,
          level: 0.032 - i * 0.004,
          type: "sine",
          pan: 0.6 - i * 0.35,
        });
      }
    });
  }

  private buildSakura(ctx: AudioContext, out: GainNode) {
    this.pad(ctx, out, [50, 57, 62, 64, 69], 0.072, 1050, {
      type: "triangle",
      attack: 3.4,
      detune: 4,
    });
    const breeze = this.loopNoise(ctx, out, "brown", "lowpass", 620, 0.5, 0.035);
    this.addLfo(ctx, breeze.gain, 0.05, 0.012);
    const petals = this.loopNoise(ctx, out, "white", "bandpass", 4600, 0.7, 0.012);
    this.addLfo(ctx, petals.gain, 0.12, 0.006);

    // Japanese hirajoshi-flavoured D scale: D E F A Bb.
    const scale = [62, 64, 65, 69, 70, 74, 76, 77, 81, 82];
    const phrase = () => {
      const t0 = ctx.currentTime + 0.35;
      const start = Math.floor(rand(0, 3));
      const count = 4 + Math.floor(rand(0, 4));
      this.tone(ctx, out, {
        freq: midiToFreq(50),
        at: t0,
        attack: 0.02,
        decay: 3.2,
        level: 0.07,
        type: "sine",
        filter: 520,
        pan: -0.15,
      });
      for (let i = 0; i < count; i++) {
        const midi = scale[Math.min(scale.length - 1, start + i)];
        const at = t0 + i * rand(0.22, 0.38);
        this.pluck(ctx, out, midi, at, 0.086, {
          decay: 2.0,
          filter: 2400,
          harmonic: 0.22,
          pan: rand(-0.5, 0.5),
        });
      }
    };
    phrase();
    this.every(7400, phrase);

    // Glass wind chimes answering each phrase.
    const chimes = [86, 89, 91, 93, 98];
    const chime = () => {
      const t0 = ctx.currentTime + rand(0.25, 0.7);
      const count = 2 + Math.floor(rand(0, 2));
      for (let i = 0; i < count; i++) {
        const midi = pickOne(chimes);
        const at = t0 + i * rand(0.28, 0.45);
        const pan = rand(-0.6, 0.6);
        this.tone(ctx, out, {
          freq: midiToFreq(midi),
          at,
          attack: 0.004,
          decay: rand(2.0, 2.8),
          level: 0.03,
          type: "sine",
          pan,
        });
        this.tone(ctx, out, {
          freq: midiToFreq(midi) * 2.01,
          at,
          attack: 0.003,
          decay: 1.0,
          level: 0.008,
          type: "sine",
          pan: -pan,
        });
      }
    };
    this.every(9400, () => {
      if (Math.random() < 0.8) chime();
    });
  }

  private buildNeon(ctx: AudioContext, out: GainNode) {
    this.pad(ctx, out, [45, 52, 57, 64], 0.052, 560, {
      type: "sawtooth",
      attack: 2.4,
      detune: 8,
    });
    const air = this.loopNoise(ctx, out, "white", "bandpass", 5200, 0.6, 0.015);
    this.addLfo(ctx, air.gain, 0.13, 0.007);

    const progression = [
      { root: 45, notes: [57, 60, 64, 69] }, // Am
      { root: 41, notes: [53, 57, 60, 65] }, // F
      { root: 48, notes: [55, 60, 64, 67] }, // C
      { root: 43, notes: [55, 59, 62, 67] }, // G
    ];
    const arpOrder = [0, 1, 2, 3, 2, 1, 2, 3];
    let step = 0;
    const stepFn = () => {
      const t = ctx.currentTime + 0.04;
      const chord = progression[Math.floor(step / 8) % progression.length];
      const pos = step % 8;
      const midi = chord.notes[arpOrder[pos]];
      const pan = pos % 2 === 0 ? -0.38 : 0.38;

      // Glowing synth arpeggio.
      this.tone(ctx, out, {
        freq: midiToFreq(midi),
        at: t,
        attack: 0.006,
        decay: 0.24,
        level: 0.068,
        type: "sawtooth",
        filter: pos % 4 === 0 ? 2100 : 1600,
        q: 1.2,
        pan,
      });
      this.tone(ctx, out, {
        freq: midiToFreq(midi + 12),
        at: t,
        attack: 0.004,
        decay: 0.14,
        level: 0.018,
        type: "triangle",
        pan: -pan,
      });

      // Octave bass pulse.
      if (pos % 2 === 0) {
        const bassMidi = chord.root + (pos % 4 === 2 ? 12 : 0);
        this.tone(ctx, out, {
          freq: midiToFreq(bassMidi),
          at: t,
          attack: 0.012,
          hold: 0.07,
          decay: 0.38,
          level: 0.14,
          type: "sawtooth",
          filter: 380,
          q: 1.4,
        });
        this.tone(ctx, out, {
          freq: midiToFreq(bassMidi),
          at: t,
          attack: 0.01,
          hold: 0.05,
          decay: 0.35,
          level: 0.11,
          type: "sine",
        });
      }

      // Crisp hats and a soft electronic snare on the backbeat.
      if (pos % 2 === 1) {
        this.noiseBurst(ctx, out, {
          at: t,
          dur: 0.055,
          level: 0.032,
          filter: 7200,
          filterType: "highpass",
          q: 0.7,
          pan: pan * 0.5,
        });
      }
      if (pos === 2 || pos === 6) {
        this.noiseBurst(ctx, out, {
          at: t,
          dur: 0.11,
          level: 0.03,
          filter: 1400,
          filterType: "bandpass",
          q: 0.9,
        });
      }
      step += 1;
    };
    stepFn();
    this.every(280, stepFn);

    // Occasional data-spark gliss.
    this.every(9200, () => {
      if (Math.random() > 0.62) return;
      const base = rand(1700, 2900);
      this.tone(ctx, out, {
        freq: base,
        freqEnd: base * 0.45,
        at: ctx.currentTime + rand(0.1, 0.3),
        attack: 0.005,
        decay: 0.17,
        level: 0.026,
        type: "square",
        filter: 3200,
        pan: rand(-0.6, 0.6),
      });
    });
  }

  private buildForest(ctx: AudioContext, out: GainNode) {
    this.pad(ctx, out, [43, 50, 55, 62, 67], 0.07, 760, {
      type: "triangle",
      attack: 4,
      detune: 4,
    });
    const breeze = this.loopNoise(ctx, out, "brown", "lowpass", 540, 0.5, 0.05);
    this.addLfo(ctx, breeze.gain, 0.06, 0.018);
    const leaves = this.loopNoise(ctx, out, "white", "bandpass", 4200, 1.4, 0.018);
    this.addLfo(ctx, leaves.gain, 0.11, 0.009);
    const stream = this.loopNoise(ctx, out, "white", "bandpass", 1100, 0.4, 0.028);
    this.addLfo(ctx, stream.gain, 0.16, 0.008);
    this.loopNoise(ctx, out, "brown", "lowpass", 780, 0.5, 0.016);

    // Woodland birdsong: whistles, tweets and quick trills.
    const bird = () => {
      const at0 = ctx.currentTime + rand(0.15, 0.8);
      const pan = rand(-0.8, 0.8);
      const kind = Math.random();
      const repeats = 1 + Math.floor(rand(0, 3));
      let at = at0;
      for (let i = 0; i < repeats; i++) {
        if (kind < 0.52) {
          const f = rand(2100, 3000);
          this.tone(ctx, out, {
            freq: f,
            freqEnd: f * rand(1.12, 1.34),
            at,
            attack: 0.018,
            decay: 0.12,
            level: 0.055,
            type: "sine",
            pan,
          });
          at += rand(0.14, 0.22);
        } else if (kind < 0.8) {
          const f = rand(2900, 3700);
          this.tone(ctx, out, {
            freq: f * 1.15,
            freqEnd: f * 0.85,
            at,
            attack: 0.01,
            decay: 0.075,
            level: 0.044,
            type: "sine",
            pan,
          });
          at += 0.09;
        } else {
          const f = rand(2500, 3300);
          for (let j = 0; j < 4; j++) {
            this.tone(ctx, out, {
              freq: f,
              freqEnd: f * 0.92,
              at: at + j * 0.065,
              attack: 0.008,
              decay: 0.05,
              level: 0.032,
              type: "triangle",
              pan,
            });
          }
        }
      }
    };
    bird();
    this.every(2600, () => {
      if (Math.random() < 0.8) bird();
    });

    // Warm wooden marimba motif wandering through the trees.
    const scale = [67, 69, 71, 74, 76, 79, 81];
    const phrase = () => {
      const t0 = ctx.currentTime + 0.4;
      const start = Math.floor(rand(0, 3));
      const count = 3 + Math.floor(rand(0, 3));
      for (let i = 0; i < count; i++) {
        const midi = scale[Math.min(scale.length - 1, start + i)];
        const at = t0 + i * rand(0.38, 0.56);
        const pan = rand(-0.45, 0.45);
        this.tone(ctx, out, {
          freq: midiToFreq(midi),
          at,
          attack: 0.006,
          decay: 1.5,
          level: 0.072,
          type: "triangle",
          filter: 1600,
          pan,
        });
        this.tone(ctx, out, {
          freq: midiToFreq(midi + 12),
          at,
          attack: 0.004,
          decay: 0.7,
          level: 0.018,
          type: "sine",
          pan: -pan,
        });
      }
    };
    phrase();
    this.every(10600, phrase);
  }

  private buildLavender(ctx: AudioContext, out: GainNode) {
    this.pad(ctx, out, [51, 58, 63, 67, 70], 0.078, 900, {
      type: "sine",
      attack: 4,
      detune: 4,
    });
    const air = this.loopNoise(ctx, out, "white", "bandpass", 5000, 0.8, 0.016);
    this.addLfo(ctx, air.gain, 0.09, 0.007);
    this.loopNoise(ctx, out, "brown", "lowpass", 700, 0.5, 0.02);

    // Celesta music box in Eb major.
    const scale = [63, 67, 70, 72, 75, 79, 82, 84, 87];
    const phrase = () => {
      const t0 = ctx.currentTime + 0.35;
      const start = Math.floor(rand(0, 3));
      const count = 5 + Math.floor(rand(0, 3));
      this.tone(ctx, out, {
        freq: midiToFreq(51),
        at: t0,
        attack: 0.012,
        decay: 3.2,
        level: 0.068,
        type: "sine",
        filter: 900,
        pan: -0.15,
      });
      for (let i = 0; i < count; i++) {
        const midi = scale[Math.min(scale.length - 1, start + i)];
        const at = t0 + i * rand(0.3, 0.44);
        const pan = Math.sin(i * 1.3) * 0.55;
        this.tone(ctx, out, {
          freq: midiToFreq(midi),
          at,
          attack: 0.004,
          decay: rand(2.1, 2.7),
          level: 0.074,
          type: "sine",
          pan,
        });
        this.tone(ctx, out, {
          freq: midiToFreq(midi + 12),
          at,
          attack: 0.003,
          decay: 0.95,
          level: 0.019,
          type: "triangle",
          pan: -pan,
        });
      }
    };
    phrase();
    this.every(6200, phrase);

    // High starlight sparkles.
    this.every(8400, () => {
      if (Math.random() > 0.75) return;
      const at = ctx.currentTime + rand(0.2, 0.7);
      const midi = pickOne([84, 87, 91, 94]);
      const pan = rand(-0.6, 0.6);
      this.tone(ctx, out, {
        freq: midiToFreq(midi),
        at,
        attack: 0.004,
        decay: 2.4,
        level: 0.028,
        type: "sine",
        pan,
      });
      this.tone(ctx, out, {
        freq: midiToFreq(midi) * 2.01,
        at,
        attack: 0.003,
        decay: 1.0,
        level: 0.007,
        type: "sine",
        pan: -pan,
      });
    });

    // Gentle rising dream bubbles.
    this.every(11800, () => {
      if (Math.random() > 0.62) return;
      const base = rand(420, 620);
      this.tone(ctx, out, {
        freq: base,
        freqEnd: base * 1.55,
        at: ctx.currentTime + rand(0.2, 0.6),
        attack: 0.04,
        decay: 0.62,
        level: 0.028,
        type: "sine",
        pan: rand(-0.6, 0.6),
      });
    });
  }
}

export const themeAudio = new ThemeAudioEngine();
