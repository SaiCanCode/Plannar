/**
 * Generative background sound for reading focus sessions.
 *
 * Everything is synthesised live with the Web Audio API — no audio files to
 * download, no licences, no streaming. Every sound is intentionally quiet and
 * slow so it sits under the reading instead of competing with it.
 */

import type { AmbientSound } from "./readerPrefs";

const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0.35;
  return Math.min(1, Math.max(0, value));
}

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timers: number[] = [];
  private kind: AmbientSound = "off";
  private volume = 0.35;
  private visibilityBound = false;

  private visibilityHandler = () => {
    const ctx = this.ctx;
    if (!ctx || ctx.state === "closed") return;
    if (document.hidden) {
      void ctx.suspend().catch(() => {});
    } else if (this.kind !== "off") {
      void ctx.resume().catch(() => {});
    }
  };

  get current(): AmbientSound {
    return this.kind;
  }

  start(kind: AmbientSound, volume: number = this.volume) {
    this.stop();
    this.kind = kind;
    this.volume = clampVolume(volume);
    if (kind === "off") return;

    const Ctor = getAudioContextCtor();
    if (!Ctor) return;
    let ctx: AudioContext;
    try {
      ctx = new Ctor();
    } catch {
      return;
    }
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(Math.max(0.0001, this.volume), ctx.currentTime + 1.4);
    master.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;

    try {
      switch (kind) {
        case "rain":
          this.buildRain(ctx, master);
          break;
        case "forest":
          this.buildForest(ctx, master);
          break;
        case "cafe":
          this.buildCafe(ctx, master);
          break;
        case "pad":
          this.buildPad(ctx, master);
          break;
        case "lofi":
          this.buildLofi(ctx, master);
          break;
        default:
          break;
      }
    } catch {
      // If building failed (unsupported node type), fail quietly.
    }
    this.bindVisibility();
  }

  setVolume(volume: number) {
    this.volume = clampVolume(volume);
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || ctx.state === "closed") return;
    try {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(Math.max(0.0001, this.volume), ctx.currentTime, 0.06);
    } catch {
      // ignore
    }
  }

  stop() {
    const ctx = this.ctx;
    const master = this.master;
    this.clearTimers();
    this.unbindVisibility();
    this.ctx = null;
    this.master = null;
    this.kind = "off";
    if (!ctx) return;
    if (master) {
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.07);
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
    }, 420);
  }

  /** Soft three-note bell played when a focus session finishes. */
  chime() {
    const Ctor = getAudioContextCtor();
    if (!Ctor) return;
    let ctx: AudioContext;
    try {
      ctx = new Ctor();
    } catch {
      return;
    }
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    const out = ctx.createGain();
    out.gain.value = Math.max(0.05, this.volume * 0.55);
    out.connect(ctx.destination);
    const t0 = ctx.currentTime + 0.05;
    [76, 83, 88].forEach((midi, i) => {
      const at = t0 + i * 0.17;
      for (const [type, level] of [
        ["sine", 0.2],
        ["triangle", 0.07],
      ] as const) {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = midiToFreq(midi);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(level, at + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 2.2);
        osc.connect(g).connect(out);
        osc.start(at);
        osc.stop(at + 2.3);
      }
    });
    window.setTimeout(() => {
      try {
        void ctx.close().catch(() => {});
      } catch {
        // ignore
      }
    }, 3400);
  }

  /* ---------------------------------------------------------------- */

  private every(ms: number, fn: () => void) {
    const id = window.setInterval(() => {
      if (!this.ctx || this.ctx.state === "closed") return;
      try {
        fn();
      } catch {
        // ignore a single failed blip
      }
    }, ms);
    this.timers.push(id);
  }

  private clearTimers() {
    for (const id of this.timers) window.clearInterval(id);
    this.timers = [];
  }

  private bindVisibility() {
    if (this.visibilityBound || typeof document === "undefined") return;
    document.addEventListener("visibilitychange", this.visibilityHandler);
    this.visibilityBound = true;
  }

  private unbindVisibility() {
    if (!this.visibilityBound || typeof document === "undefined") return;
    document.removeEventListener("visibilitychange", this.visibilityHandler);
    this.visibilityBound = false;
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

  private blip(
    ctx: AudioContext,
    out: AudioNode,
    opts: {
      type: OscillatorType;
      freq: number;
      freqEnd?: number;
      level: number;
      attack: number;
      decay: number;
      delay?: number;
    }
  ) {
    const t = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    osc.type = opts.type;
    osc.frequency.setValueAtTime(opts.freq, t);
    if (opts.freqEnd && opts.freqEnd > 0) {
      osc.frequency.exponentialRampToValueAtTime(opts.freqEnd, t + opts.attack + opts.decay);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(opts.level, t + Math.max(0.004, opts.attack));
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.attack + opts.decay);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + opts.attack + opts.decay + 0.05);
  }

  /* ---------------------------------------------------------------- */
  /* Sound scenes                                                      */
  /* ---------------------------------------------------------------- */

  private buildRain(ctx: AudioContext, out: GainNode) {
    const hiss = this.loopNoise(ctx, out, "white", "bandpass", 1500, 0.4, 0.2);
    this.addLfo(ctx, hiss.gain, 0.09, 0.055);
    this.loopNoise(ctx, out, "brown", "lowpass", 420, 0.5, 0.15);
    this.every(160, () => {
      if (Math.random() > 0.42) return;
      this.blip(ctx, out, {
        type: "sine",
        freq: 1200 + Math.random() * 1500,
        freqEnd: 650 + Math.random() * 300,
        level: 0.02,
        attack: 0.006,
        decay: 0.085,
      });
    });
  }

  private buildForest(ctx: AudioContext, out: GainNode) {
    const breeze = this.loopNoise(ctx, out, "brown", "lowpass", 520, 0.5, 0.2);
    this.addLfo(ctx, breeze.gain, 0.06, 0.06);
    const leaves = this.loopNoise(ctx, out, "white", "bandpass", 4200, 1.6, 0.016);
    this.addLfo(ctx, leaves.gain, 0.11, 0.008);
    this.every(2300, () => {
      if (Math.random() > 0.55) return;
      const base = 2050 + Math.random() * 900;
      const count = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        this.blip(ctx, out, {
          type: "sine",
          freq: base * (0.92 + Math.random() * 0.16),
          freqEnd: base * (1.25 + Math.random() * 0.25),
          level: 0.026,
          attack: 0.018,
          decay: 0.075,
          delay: i * 0.16,
        });
      }
    });
  }

  private buildCafe(ctx: AudioContext, out: GainNode) {
    const murmur = this.loopNoise(ctx, out, "brown", "lowpass", 760, 0.5, 0.21);
    this.addLfo(ctx, murmur.gain, 0.05, 0.06);
    this.loopNoise(ctx, out, "white", "bandpass", 2400, 0.6, 0.022);
    this.every(3100, () => {
      if (Math.random() > 0.4) return;
      this.blip(ctx, out, {
        type: "triangle",
        freq: 1500 + Math.random() * 1400,
        level: 0.012,
        attack: 0.005,
        decay: 0.22,
      });
    });
  }

  private buildPad(ctx: AudioContext, out: GainNode) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1050;
    filter.Q.value = 0.4;
    filter.connect(out);
    this.addLfo(ctx, filter.frequency, 0.07, 210);

    const chords: number[][] = [
      [45, 52, 60, 64, 71], // Am9
      [41, 48, 57, 60, 64], // Fmaj7
      [36, 43, 52, 59, 64], // Cmaj7
      [43, 50, 59, 62, 64], // G6/9
    ];
    const chordDur = 9.5;
    let index = 0;

    const playChord = () => {
      const notes = chords[index % chords.length];
      index += 1;
      const t = ctx.currentTime;
      const dur = chordDur + 1.4;
      notes.forEach((midi, noteIndex) => {
        const voices: Array<[OscillatorType, number, number]> = [
          ["sine", 0, 0.05],
          ["triangle", 5, 0.026],
        ];
        for (const [type, detune, level] of voices) {
          const osc = ctx.createOscillator();
          osc.type = type;
          osc.frequency.value = midiToFreq(midi);
          osc.detune.value = detune + (Math.random() * 4 - 2);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(noteIndex === 0 ? level * 1.2 : level, t + 2.6);
          g.gain.setValueAtTime(noteIndex === 0 ? level * 1.2 : level, t + dur - 2.8);
          g.gain.linearRampToValueAtTime(0.0001, t + dur);
          osc.connect(g);
          g.connect(filter);
          osc.start(t);
          osc.stop(t + dur + 0.1);
        }
      });
    };

    playChord();
    this.every(chordDur * 1000, playChord);
  }

  private buildLofi(ctx: AudioContext, out: GainNode) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1550;
    filter.Q.value = 0.5;
    filter.connect(out);

    const vinyl = this.loopNoise(ctx, out, "white", "highpass", 3600, 0.5, 0.006);
    this.addLfo(ctx, vinyl.gain, 0.4, 0.003);

    const chords: number[][] = [
      [50, 53, 57, 60, 64], // Dm9
      [43, 53, 59, 64, 69], // G13
      [48, 55, 59, 62, 64], // Cmaj9
      [45, 52, 55, 59, 64], // Am9
    ];
    const beat = 60 / 72;
    const chordDur = beat * 4;
    let chordIndex = 0;
    let beatIndex = 0;

    const playChord = () => {
      const notes = chords[chordIndex % chords.length];
      chordIndex += 1;
      const t = ctx.currentTime;
      notes.forEach((midi, i) => {
        const at = t + i * 0.055;
        const voices: Array<[OscillatorType, number]> = [
          ["triangle", 0.055],
          ["sine", 0.032],
        ];
        for (const [type, level] of voices) {
          const osc = ctx.createOscillator();
          osc.type = type;
          osc.frequency.value = midiToFreq(midi);
          osc.detune.value = 4;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, at);
          g.gain.linearRampToValueAtTime(level, at + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, at + chordDur * 0.96);
          osc.connect(g);
          g.connect(filter);
          osc.start(at);
          osc.stop(at + chordDur + 0.1);
        }
      });
      // Soft counter-melody note on top, like a Rhodes drifting in.
      if (Math.random() < 0.7) {
        const top = notes[notes.length - 1] + 12;
        this.blip(ctx, filter, {
          type: "sine",
          freq: midiToFreq(top),
          level: 0.022,
          attack: 0.04,
          decay: 1.6,
          delay: chordDur * 0.5,
        });
      }
    };

    const playBeat = () => {
      const t = ctx.currentTime;
      const position = beatIndex % 4;
      beatIndex += 1;
      if (position === 0 || position === 2) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(105, t);
        osc.frequency.exponentialRampToValueAtTime(46, t + 0.12);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(position === 0 ? 0.085 : 0.06, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.3);
      }
      if (position === 1 || position === 3) {
        const source = ctx.createBufferSource();
        source.buffer = this.noiseBuffer(ctx, "white");
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 6000;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.013, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
        source.connect(hp);
        hp.connect(g);
        g.connect(out);
        source.start(t);
        source.stop(t + 0.12);
      }
    };

    playChord();
    playBeat();
    this.every(chordDur * 1000, playChord);
    this.every(beat * 1000, playBeat);
  }
}

export const ambientAudio = new AmbientAudioEngine();
