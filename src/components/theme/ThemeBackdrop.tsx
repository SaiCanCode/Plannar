import { useEffect, useMemo, type CSSProperties, type ReactNode } from "react";
import { useUIStore } from "@/store";
import "./theme-backdrop.css";

/**
 * Theme ambience: one fixed, click-through layer sitting behind the whole app.
 * Every preset theme gets its own scene (petals for Sakura, code rain for
 * Neon/Cyber, stars for Night, …). Scenes are plain DOM + CSS keyframes so
 * they cost almost nothing and never block clicks.
 */

export const BACKDROP_THEME_IDS = [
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

type BackdropThemeId = (typeof BACKDROP_THEME_IDS)[number];

/** Lets us pass CSS custom properties through the style prop without casts everywhere. */
function vars(input: Record<string, string | number>): CSSProperties {
  return input as unknown as CSSProperties;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const range = (count: number) => Array.from({ length: count }, (_, i) => i);
const between = (r: () => number, min: number, max: number) => min + (max - min) * r();
const px = (n: number) => `${n.toFixed(1)}px`;
const sec = (n: number) => `${n.toFixed(2)}s`;

function pick<T>(r: () => number, list: readonly T[]): T {
  return list[Math.min(list.length - 1, Math.floor(r() * list.length))];
}

/* ------------------------------------------------------------------ */
/* Falling pieces (leaves + petals)                                    */
/* ------------------------------------------------------------------ */

interface FallingSpec {
  left: number;
  dur: number;
  delay: number;
  wind: number;
  spin: number;
  sway: number;
  sdur: number;
  sdelay: number;
  w: number;
  h: number;
  c1: string;
  c2: string;
  o: number;
  blur?: number;
  petal?: boolean;
}

function FallingItem({
  left,
  dur,
  delay,
  wind,
  spin,
  sway,
  sdur,
  sdelay,
  w,
  h,
  c1,
  c2,
  o,
  blur = 0,
  petal = false,
}: FallingSpec) {
  return (
    <span
      className={petal ? "pd-fall pd-petal-fall" : "pd-fall pd-leaf-fall"}
      style={vars({
        "--x": `${left.toFixed(2)}%`,
        "--dur": sec(dur),
        "--delay": sec(-delay),
        "--wind": `${wind.toFixed(0)}px`,
      })}
    >
      <span
        className="pd-sway"
        style={vars({
          "--sdur": sec(sdur),
          "--sdelay": sec(-sdelay),
          "--sway": `${sway.toFixed(0)}px`,
          "--spin": `${spin.toFixed(0)}deg`,
        })}
      >
        <span
          className={petal ? "pd-leaf pd-petal" : "pd-leaf"}
          style={vars({
            "--w": px(w),
            "--h": px(h),
            "--c1": c1,
            "--c2": c2,
            "--o": o.toFixed(2),
            "--blur": px(blur),
          })}
        />
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Scenes                                                              */
/* ------------------------------------------------------------------ */

function buildPaper(r: () => number): ReactNode {
  const colors = ["#D97706", "#B45309", "#78716C", "#A8A29E", "#F59E0B"];
  return (
    <>
      <span className="pd-glow pd-paper-glow-a" />
      <span className="pd-glow pd-paper-glow-b" />
      {range(30).map((i) => (
        <span
          key={i}
          className="pd-mote"
          style={vars({
            left: `${between(r, 2, 98).toFixed(2)}%`,
            top: `${between(r, 6, 96).toFixed(2)}%`,
            "--s": px(between(r, 3, 7)),
            "--c": pick(r, colors),
            "--o": between(r, 0.22, 0.52).toFixed(2),
            "--dx": `${between(r, -70, 70).toFixed(0)}px`,
            "--dy": `${between(r, -240, -90).toFixed(0)}px`,
            "--dur": sec(between(r, 20, 46)),
            "--delay": sec(-between(r, 0, 46)),
          })}
        />
      ))}
    </>
  );
}

function buildSlate(r: () => number): ReactNode {
  return (
    <>
      <span className="pd-slate-grid" />
      <span className="pd-glow pd-slate-glow-a" />
      <span className="pd-glow pd-slate-glow-b" />
      {range(16).map((i) => (
        <span
          key={i}
          className="pd-tile"
          style={vars({
            left: `${between(r, 2, 92).toFixed(2)}%`,
            top: `${between(r, 2, 92).toFixed(2)}%`,
            "--s": px(between(r, 12, 44)),
            "--dx": `${between(r, -150, 150).toFixed(0)}px`,
            "--dy": `${between(r, -130, 150).toFixed(0)}px`,
            "--rot": `${between(r, -110, 110).toFixed(0)}deg`,
            "--dur": sec(between(r, 24, 50)),
            "--delay": sec(-between(r, 0, 50)),
            "--o": between(r, 0.45, 0.9).toFixed(2),
          })}
        />
      ))}
      {/* Little blue bubbles drifting up behind the blueprint grid. */}
      {range(24).map((i) => (
        <span
          key={`bubble-${i}`}
          className="pd-slate-bubble"
          style={vars({
            "--x": `${between(r, 2, 96).toFixed(2)}%`,
            "--s": px(i % 4 === 0 ? between(r, 30, 58) : between(r, 9, 31)),
            "--dx": `${between(r, -58, 58).toFixed(0)}px`,
            "--o": between(r, 0.34, i % 4 === 0 ? 0.52 : 0.74).toFixed(2),
            "--dur": sec(between(r, i % 4 === 0 ? 30 : 18, i % 4 === 0 ? 48 : 36)),
            "--delay": sec(-between(r, 0, 42)),
            "--blur": px(i % 5 === 0 ? between(r, 0.7, 1.5) : 0),
          })}
        />
      ))}
    </>
  );
}

function buildSage(r: () => number): ReactNode {
  const palette: [string, string][] = [
    ["#86EFAC", "#15803D"],
    ["#4ADE80", "#166534"],
    ["#BBF7D0", "#22C55E"],
    ["#A7F3D0", "#047857"],
    ["#6EE7B7", "#15803D"],
    ["#D9F99D", "#4D7C0F"],
  ];
  return (
    <>
      <span className="pd-glow pd-sage-glow-a" />
      <span className="pd-glow pd-sage-glow-b" />
      {range(18).map((i) => {
        const [c1, c2] = pick(r, palette);
        const dur = between(r, 13, 27);
        const sdelay = between(r, 0, 6);
        return (
          <FallingItem
            key={i}
            left={between(r, 1, 99)}
            dur={dur}
            delay={between(r, 0, dur)}
            wind={between(r, -90, 110)}
            spin={between(r, 160, 420)}
            sway={between(r, 18, 46)}
            sdur={between(r, 2.6, 4.8)}
            sdelay={sdelay}
            w={between(r, 10, 18)}
            h={between(r, 17, 29)}
            c1={c1}
            c2={c2}
            o={between(r, 0.42, 0.68)}
          />
        );
      })}
      <SageGarden />
    </>
  );
}

function buildDune(r: () => number): ReactNode {
  const colors = ["#D97706", "#B45309", "#92400E", "#F59E0B", "#78350F"];
  return (
    <>
      <span className="pd-glow pd-dune-glow" />
      <span className="pd-glow pd-dune-haze" />
      {range(5).map((i) => (
        <span
          key={`gust-${i}`}
          className="pd-gust"
          style={vars({
            top: `${(12 + i * 17 + between(r, -5, 5)).toFixed(1)}%`,
            "--w": `${between(r, 30, 58).toFixed(1)}vw`,
            "--h": px(between(r, 50, 120)),
            "--o": between(r, 0.55, 0.9).toFixed(2),
            "--dur": sec(between(r, 16, 30)),
            "--delay": sec(-between(r, 0, 30)),
          })}
        />
      ))}
      {range(38).map((i) => {
        const dur = between(r, 9, 24);
        return (
          <span
            key={`grain-${i}`}
            className="pd-grain"
            style={vars({
              top: `${between(r, 6, 96).toFixed(2)}%`,
              "--s": px(between(r, 2, 5.5)),
              "--c": pick(r, colors),
              "--o": between(r, 0.25, 0.55).toFixed(2),
              "--dy": `${between(r, -34, 34).toFixed(0)}px`,
              "--dur": sec(dur),
              "--delay": sec(-between(r, 0, dur)),
              "--blur": px(r() > 0.78 ? between(r, 1, 2.2) : 0),
            })}
          />
        );
      })}
    </>
  );
}

function buildNight(r: () => number): ReactNode {
  const colors = ["#FFFFFF", "#E0F2FE", "#BAE6FD", "#FDE68A", "#A5B4FC"];
  return (
    <>
      <span className="pd-glow pd-night-glow-a" />
      <span className="pd-glow pd-night-glow-b" />
      <span className="pd-moon-wrap">
        <span className="pd-moon-glow" />
        <span className="pd-moon" />
      </span>
      {range(80).map((i) => (
        <span
          key={i}
          className="pd-star"
          style={vars({
            "--x": `${between(r, 1, 99).toFixed(2)}%`,
            "--y": `${between(r, 1, 97).toFixed(2)}%`,
            "--s": px(r() > 0.9 ? between(r, 2.8, 3.8) : between(r, 1.4, 2.6)),
            "--c": pick(r, colors),
            "--o": between(r, 0.55, 0.95).toFixed(2),
            "--dur": sec(between(r, 2.4, 6.5)),
            "--delay": sec(-between(r, 0, 6.5)),
          })}
        />
      ))}
      {[0, 1, 2].map((i) => (
        <span
          key={`shoot-${i}`}
          className="pd-shoot"
          style={vars({
            "--x": `${(8 + i * 15 + between(r, 0, 8)).toFixed(1)}%`,
            "--y": `${(6 + i * 9 + between(r, 0, 6)).toFixed(1)}%`,
            "--dur": sec(between(r, 11, 17)),
            "--delay": sec(1.5 + i * 5 + between(r, 0, 2)),
          })}
        />
      ))}
    </>
  );
}

function buildSakura(r: () => number): ReactNode {
  const palette: [string, string][] = [
    ["#FFD1E3", "#FF8FBD"],
    ["#FFB7D5", "#F472B6"],
    ["#FBCFE8", "#EC4899"],
    ["#FFC2D9", "#FB7185"],
    ["#FFD9E8", "#F472B6"],
    ["#FFB3D0", "#DB2777"],
  ];
  return (
    <>
      <span className="pd-glow pd-sakura-glow-a" />
      <span className="pd-glow pd-sakura-glow-b" />
      <SakuraTree />
      {range(42).map((i) => {
        const [c1, c2] = pick(r, palette);
        // A few larger, softer petals sit "closer to the camera".
        const foreground = i < 6;
        const w = foreground ? between(r, 20, 29) : between(r, 10, 19);
        const dur = foreground ? between(r, 10, 16) : between(r, 9, 20);
        return (
          <FallingItem
            key={`petal-${i}`}
            left={between(r, 1, 99)}
            dur={dur}
            delay={between(r, 0, dur)}
            wind={between(r, -140, 170)}
            spin={between(r, 200, 520)}
            sway={between(r, 22, 64)}
            sdur={between(r, 2.2, 4.2)}
            sdelay={between(r, 0, 4)}
            w={w}
            h={w * between(r, 0.72, 0.95)}
            c1={c1}
            c2={c2}
            o={foreground ? between(r, 0.4, 0.54) : between(r, 0.68, 0.95)}
            blur={foreground ? between(r, 1.2, 2.2) : 0}
            petal
          />
        );
      })}
      {/* Whole five-petal blossoms tumbling down with the loose petals. */}
      {range(16).map((i) => {
        const [c1, c2] = pick(r, palette);
        const foreground = i < 3;
        const dur = foreground ? between(r, 11, 17) : between(r, 13, 23);
        return (
          <FallingBlossom
            key={`flower-${i}`}
            left={between(r, 2, 98)}
            dur={dur}
            delay={between(r, 0, dur)}
            wind={between(r, -130, 150)}
            spin={between(r, 150, 340)}
            sway={between(r, 20, 56)}
            sdur={between(r, 2.6, 4.4)}
            sdelay={between(r, 0, 4)}
            w={foreground ? between(r, 27, 37) : between(r, 13, 24)}
            c1={c1}
            c2={c2}
            o={foreground ? between(r, 0.48, 0.62) : between(r, 0.7, 0.92)}
            blur={foreground ? between(r, 0.9, 1.8) : 0}
          />
        );
      })}
    </>
  );
}

const CODE_GLYPHS =
  "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789ABCDEF01<>[]{}#$%&*+=/ｦｧｨｩｪｫｬｭｮｯ".split(
    ""
  );

function buildNeon(r: () => number): ReactNode {
  const columns = 28;
  return (
    <>
      <span className="pd-glow pd-neon-glow-a" />
      <span className="pd-glow pd-neon-glow-b" />
      {range(columns).map((i) => {
        const length = Math.round(between(r, 16, 36));
        let text = "";
        for (let c = 0; c < length; c++) {
          text += pick(r, CODE_GLYPHS);
          if (c < length - 1) text += "\n";
        }
        const dur = between(r, 5.5, 14);
        // Mostly cyan; every fourth-ish stream glows pink like a warning trace.
        const color = i % 4 === 2 ? "244, 114, 182" : "34, 211, 238";
        return (
          <span
            key={i}
            className="pd-code-col"
            style={vars({
              "--x": `${((i + between(r, 0.1, 0.9)) / columns * 100).toFixed(2)}%`,
              "--fs": px(between(r, 12, 17)),
              "--c": color,
              "--o": between(r, 0.3, 0.72).toFixed(2),
              "--dur": sec(dur),
              "--delay": sec(-between(r, 0, dur)),
            })}
          >
            {text}
          </span>
        );
      })}
      <span className="pd-scanlines" />
    </>
  );
}

function buildForest(r: () => number): ReactNode {
  const leafPalette: [string, string][] = [
    ["#4ADE80", "#15803D"],
    ["#86EFAC", "#166534"],
    ["#BEF264", "#3F6212"],
    ["#A3E635", "#4D7C0F"],
    ["#34D399", "#047857"],
    ["#D9F99D", "#65A30D"],
  ];
  return (
    <>
      <span className="pd-glow pd-forest-glow-a" />
      <span className="pd-glow pd-forest-glow-b" />
      {range(4).map((i) => (
        <span
          key={`ray-${i}`}
          className="pd-ray"
          style={vars({
            "--x": `${(4 + i * 24 + between(r, -4, 4)).toFixed(1)}%`,
            "--w": px(between(r, 70, 150)),
            "--rot": `${between(r, 14, 24).toFixed(1)}deg`,
            "--o": between(r, 0.5, 0.85).toFixed(2),
            "--delay": sec(-between(r, 0, 9)),
          })}
        />
      ))}
      <ForestVinesPair />
      <ForestFloor />
      {range(24).map((i) => {
        const [c1, c2] = pick(r, leafPalette);
        const dur = between(r, 12, 26);
        return (
          <FallingItem
            key={`leaf-${i}`}
            left={between(r, 1, 99)}
            dur={dur}
            delay={between(r, 0, dur)}
            wind={between(r, -110, 130)}
            spin={between(r, 170, 440)}
            sway={between(r, 18, 50)}
            sdur={between(r, 2.6, 4.8)}
            sdelay={between(r, 0, 5)}
            w={between(r, 10, 20)}
            h={between(r, 17, 31)}
            c1={c1}
            c2={c2}
            o={between(r, 0.55, 0.85)}
          />
        );
      })}
      {range(20).map((i) => (
        <span
          key={`fly-${i}`}
          className="pd-firefly"
          style={vars({
            "--x": `${between(r, 2, 96).toFixed(2)}%`,
            "--y": `${between(r, 18, 92).toFixed(2)}%`,
            "--s": px(between(r, 4, 7)),
            "--dx1": `${between(r, -60, 60).toFixed(0)}px`,
            "--dy1": `${between(r, -70, 40).toFixed(0)}px`,
            "--dx2": `${between(r, -110, 110).toFixed(0)}px`,
            "--dy2": `${between(r, -130, 60).toFixed(0)}px`,
            "--o": between(r, 0.65, 1).toFixed(2),
            "--dur": sec(between(r, 9, 20)),
            "--delay": sec(-between(r, 0, 20)),
          })}
        />
      ))}
    </>
  );
}

function buildLavender(r: () => number): ReactNode {
  const sparkleColors = ["#FFFFFF", "#EDE9FE", "#DDD6FE", "#F5D0FE"];
  const blobs = [
    { left: "-12%", top: "-18%", w: "46vw", o: 0.9 },
    { left: "52%", top: "8%", w: "40vw", o: 0.75 },
    { left: "18%", top: "52%", w: "50vw", o: 0.7 },
    { left: "70%", top: "62%", w: "34vw", o: 0.8 },
  ];
  return (
    <>
      {blobs.map((blob, i) => (
        <span
          key={`blob-${i}`}
          className="pd-dream-blob"
          style={vars({
            left: blob.left,
            top: blob.top,
            "--w": blob.w,
            "--o": blob.o,
            "--dx": `${between(r, -70, 70).toFixed(0)}px`,
            "--dy": `${between(r, -50, 50).toFixed(0)}px`,
            "--dur": sec(between(r, 20, 34)),
            "--delay": sec(-between(r, 0, 16)),
          })}
        />
      ))}
      {range(16).map((i) => {
        const dur = between(r, 20, 42);
        return (
          <span
            key={`bubble-${i}`}
            className="pd-bubble"
            style={vars({
              "--x": `${between(r, 2, 96).toFixed(2)}%`,
              "--s": px(between(r, 8, 42)),
              "--dx": `${between(r, -70, 70).toFixed(0)}px`,
              "--o": between(r, 0.35, 0.7).toFixed(2),
              "--dur": sec(dur),
              "--delay": sec(-between(r, 0, dur)),
            })}
          />
        );
      })}
      {range(32).map((i) => (
        <span
          key={`spark-${i}`}
          className="pd-sparkle"
          style={vars({
            "--x": `${between(r, 2, 98).toFixed(2)}%`,
            "--y": `${between(r, 3, 92).toFixed(2)}%`,
            "--s": px(between(r, 7, 15)),
            "--c": pick(r, sparkleColors),
            "--o": between(r, 0.4, 0.95).toFixed(2),
            "--dur": sec(between(r, 2.6, 6)),
            "--delay": sec(-between(r, 0, 6)),
          })}
        />
      ))}
      <LavenderTree />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Sakura — growing, blooming cherry tree + drifting whole blossoms    */
/* ------------------------------------------------------------------ */

function FallingBlossom({
  left,
  dur,
  delay,
  wind,
  spin,
  sway,
  sdur,
  sdelay,
  w,
  c1,
  c2,
  o,
  blur = 0,
}: {
  left: number;
  dur: number;
  delay: number;
  wind: number;
  spin: number;
  sway: number;
  sdur: number;
  sdelay: number;
  w: number;
  c1: string;
  c2: string;
  o: number;
  blur?: number;
}) {
  return (
    <span
      className="pd-fall pd-flower-fall"
      style={vars({
        "--x": `${left.toFixed(2)}%`,
        "--dur": sec(dur),
        "--delay": sec(-delay),
        "--wind": `${wind.toFixed(0)}px`,
      })}
    >
      <span
        className="pd-sway pd-flower-sway"
        style={vars({
          "--sdur": sec(sdur),
          "--sdelay": sec(-sdelay),
          "--sway": `${sway.toFixed(0)}px`,
          "--spin": `${spin.toFixed(0)}deg`,
        })}
      >
        <span
          className="pd-flower"
          style={vars({
            "--s": px(w),
            "--c1": c1,
            "--c2": c2,
            "--o": o.toFixed(2),
            "--blur": px(blur),
          })}
        >
          {[0, 72, 144, 216, 288].map((angle) => (
            <span
              key={angle}
              className="pd-flower-petal"
              style={vars({ "--rot": `${angle}deg` })}
            />
          ))}
          <span className="pd-flower-heart" />
        </span>
      </span>
    </span>
  );
}

const SAKURA_BRANCHES: { d: string; w: number; dur: number; delay: number }[] = [
  { d: "M 96 764 C 106 676 98 612 126 540 C 142 494 150 446 158 402", w: 33, dur: 2.3, delay: 0 },
  { d: "M 118 764 C 92 750 68 748 42 754", w: 13, dur: 0.9, delay: 0.25 },
  { d: "M 130 764 C 170 752 202 746 242 754", w: 11, dur: 0.9, delay: 0.3 },
  { d: "M 128 540 C 106 468 74 406 72 326 C 70 262 48 208 26 154", w: 21, dur: 1.9, delay: 0.55 },
  { d: "M 72 326 C 104 298 132 254 170 214 C 190 190 214 164 252 142", w: 11, dur: 1.4, delay: 1.05 },
  { d: "M 92 424 C 56 404 34 364 18 324", w: 8, dur: 1.1, delay: 0.95 },
  { d: "M 40 208 C 68 176 94 152 128 122", w: 6.5, dur: 1.1, delay: 1.3 },
  { d: "M 154 468 C 196 420 252 392 310 350 C 366 310 408 268 462 240", w: 18, dur: 1.9, delay: 0.7 },
  { d: "M 258 390 C 276 330 310 286 342 240 C 370 200 404 170 446 148", w: 12, dur: 1.6, delay: 1.05 },
  { d: "M 352 310 C 402 318 450 302 496 276", w: 9, dur: 1.3, delay: 1.25 },
  { d: "M 322 260 C 312 202 330 154 366 112 C 388 88 418 68 448 54", w: 9.5, dur: 1.5, delay: 1.2 },
  { d: "M 306 214 C 276 186 242 168 204 154", w: 7, dur: 1.1, delay: 1.5 },
  { d: "M 146 592 C 204 572 258 552 316 510 C 354 484 388 460 432 444", w: 13, dur: 1.6, delay: 0.8 },
  { d: "M 308 518 C 330 554 366 578 404 590", w: 7, dur: 1.1, delay: 1.3 },
  { d: "M 378 474 C 408 500 438 514 470 522", w: 6, dur: 1.0, delay: 1.4 },
  { d: "M 385 118 C 420 110 452 112 486 128", w: 5.5, dur: 0.9, delay: 1.6 },
  { d: "M 152 470 C 190 460 226 448 264 420", w: 8, dur: 1.1, delay: 1.0 },
  { d: "M 462 240 C 490 220 518 206 548 200", w: 6, dur: 0.9, delay: 1.5 },
  { d: "M 60 380 C 46 420 44 458 56 496", w: 6, dur: 1.0, delay: 1.45 },
];

const SAKURA_CLUSTERS: { x: number; y: number; r: number; n: number }[] = [
  { x: 28, y: 168, r: 34, n: 4 },
  { x: 72, y: 130, r: 40, n: 5 },
  { x: 125, y: 120, r: 44, n: 6 },
  { x: 185, y: 146, r: 44, n: 6 },
  { x: 248, y: 146, r: 46, n: 6 },
  { x: 318, y: 148, r: 44, n: 6 },
  { x: 372, y: 112, r: 44, n: 6 },
  { x: 432, y: 80, r: 42, n: 5 },
  { x: 490, y: 126, r: 34, n: 4 },
  { x: 58, y: 238, r: 42, n: 5 },
  { x: 118, y: 226, r: 44, n: 6 },
  { x: 180, y: 222, r: 36, n: 4 },
  { x: 254, y: 246, r: 36, n: 4 },
  { x: 330, y: 236, r: 42, n: 5 },
  { x: 402, y: 244, r: 42, n: 5 },
  { x: 470, y: 198, r: 34, n: 4 },
  { x: 68, y: 334, r: 36, n: 4 },
  { x: 150, y: 332, r: 42, n: 5 },
  { x: 300, y: 326, r: 34, n: 4 },
  { x: 366, y: 314, r: 42, n: 5 },
  { x: 438, y: 302, r: 38, n: 4 },
  { x: 486, y: 278, r: 28, n: 3 },
  { x: 236, y: 410, r: 34, n: 4 },
  { x: 318, y: 520, r: 30, n: 3 },
  { x: 410, y: 560, r: 26, n: 3 },
  { x: 180, y: 470, r: 28, n: 3 },
  // Lower boughs — these sit below most content cards so the bloom stays in view.
  { x: 198, y: 584, r: 30, n: 4 },
  { x: 256, y: 558, r: 30, n: 4 },
  { x: 312, y: 514, r: 32, n: 4 },
  { x: 360, y: 488, r: 30, n: 4 },
  { x: 394, y: 454, r: 32, n: 4 },
  { x: 432, y: 442, r: 28, n: 4 },
  { x: 336, y: 560, r: 26, n: 3 },
  { x: 390, y: 590, r: 28, n: 4 },
  { x: 452, y: 514, r: 30, n: 4 },
  { x: 492, y: 528, r: 24, n: 3 },
  { x: 228, y: 500, r: 28, n: 3 },
  { x: 274, y: 532, r: 26, n: 3 },
];

function SakuraTree() {
  const r = mulberry32(hashSeed("plannar-sakura-tree-v1"));
  const blossoms: { x: number; y: number; s: number; rot: number; delay: number }[] = [];
  for (const cluster of SAKURA_CLUSTERS) {
    for (let i = 0; i < cluster.n; i++) {
      const angle = r() * Math.PI * 2;
      const radius = Math.sqrt(r()) * cluster.r;
      const x = Math.min(556, Math.max(6, cluster.x + Math.cos(angle) * radius));
      const y = Math.min(740, Math.max(10, cluster.y + Math.sin(angle) * radius * 0.82));
      const order = (cluster.x / 560) * 1.7 + Math.max(0, cluster.y - 60) / 720 * 1.05;
      const delay = Math.min(5.4, 1.3 + order + r() * 0.5);
      blossoms.push({
        x,
        y,
        s: 0.56 + r() * 0.48,
        rot: r() * 360,
        delay,
      });
    }
  }
  return (
    <svg
      className="pd-sakura-tree"
      viewBox="0 0 560 760"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="pd-sakura-bark"
          gradientUnits="userSpaceOnUse"
          x1="60"
          y1="760"
          x2="500"
          y2="40"
        >
          <stop offset="0" stopColor="#6d4352" />
          <stop offset="0.5" stopColor="#8d5a69" />
          <stop offset="1" stopColor="#b07a89" />
        </linearGradient>
        <g id="pd-sakura-blossom-shape">
          {[0, 72, 144, 216, 288].map((angle, i) => (
            <ellipse
              key={angle}
              cx="6.6"
              cy="0"
              rx="6.4"
              ry="4.2"
              transform={`rotate(${angle})`}
              fill={i % 2 === 0 ? "#ffb3d1" : "#ffd0e2"}
              opacity="0.95"
            />
          ))}
          <circle r="2.3" fill="#fde68a" />
          <circle r="0.95" fill="#fb7185" />
        </g>
      </defs>
      <g className="pd-sakura-sway">
        {SAKURA_BRANCHES.map((branch, i) => (
          <path
            key={i}
            className="pd-sakura-branch"
            pathLength={1}
            d={branch.d}
            strokeWidth={branch.w}
            style={vars({ "--dur": sec(branch.dur), "--delay": sec(branch.delay) })}
          />
        ))}
        {blossoms.map((b, i) => (
          <g key={i} transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})`}>
            <g className="pd-sakura-bloom" style={vars({ "--delay": sec(b.delay) })}>
              <use
                href="#pd-sakura-blossom-shape"
                transform={`rotate(${b.rot.toFixed(0)}) scale(${b.s.toFixed(2)})`}
              />
            </g>
          </g>
        ))}
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Sage — classical Chinese tea garden with pagoda, bamboo and steam   */
/* ------------------------------------------------------------------ */

const SAGE_CX = 170;
const SAGE_ROOF_PATH =
  "M -36 0 L 36 0 C 54 18 98 28 146 18 C 127 40 92 47 70 50 L -70 50 C -92 47 -127 40 -146 18 C -98 28 -54 18 -36 0 Z";

const SAGE_TIERS = [
  { y: 56, s: 0.42, top: 77, bottom: 112, half: 25 },
  { y: 102, s: 0.56, top: 130, bottom: 172, half: 33 },
  { y: 160, s: 0.7, top: 195, bottom: 244, half: 43 },
  { y: 230, s: 0.83, top: 271.5, bottom: 328, half: 54 },
  { y: 312, s: 0.96, top: 360, bottom: 428, half: 65 },
];

function SagePagoda() {
  return (
    <svg
      className="pd-sage-pagoda"
      viewBox="0 0 340 470"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pd-sage-roof" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a7057" />
          <stop offset="0.55" stopColor="#24553e" />
          <stop offset="1" stopColor="#153d2b" />
        </linearGradient>
        <linearGradient id="pd-sage-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fcf8ea" />
          <stop offset="1" stopColor="#e5eedd" />
        </linearGradient>
        <linearGradient id="pd-sage-door" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe4a4" />
          <stop offset="1" stopColor="#d99b44" />
        </linearGradient>
      </defs>

      {/* Stone terrace and steps */}
      <g fill="#285b42">
        <rect x="62" y="428" width="216" height="15" rx="6" opacity="0.82" />
        <rect x="88" y="442" width="164" height="11" rx="4" opacity="0.68" />
        <rect x="118" y="453" width="104" height="8" rx="3" opacity="0.5" />
      </g>
      <g stroke="#f0deb0" strokeWidth="1.4" opacity="0.55">
        <line x1="98" y1="432" x2="242" y2="432" />
        <line x1="110" y1="446" x2="230" y2="446" />
      </g>

      {/* Storeys: plaster walls, pillars, balconies and warm windows */}
      {SAGE_TIERS.map((tier, i) => {
        const left = SAGE_CX - tier.half;
        const height = tier.bottom - tier.top;
        const isBase = i === SAGE_TIERS.length - 1;
        const railY = tier.bottom - Math.min(11, height * 0.28);
        return (
          <g key={`body-${i}`}>
            <rect
              x={left}
              y={tier.top}
              width={tier.half * 2}
              height={height}
              fill="url(#pd-sage-wall)"
              stroke="rgba(20,83,45,.5)"
              strokeWidth="1.4"
            />
            <line
              x1={left + 7}
              y1={tier.top}
              x2={left + 7}
              y2={tier.bottom}
              stroke="rgba(21,83,47,.55)"
              strokeWidth={isBase ? 4 : 3}
            />
            <line
              x1={left + tier.half * 2 - 7}
              y1={tier.top}
              x2={left + tier.half * 2 - 7}
              y2={tier.bottom}
              stroke="rgba(21,83,47,.55)"
              strokeWidth={isBase ? 4 : 3}
            />
            <line
              x1={left + 4}
              y1={railY}
              x2={left + tier.half * 2 - 4}
              y2={railY}
              stroke="rgba(20,83,45,.5)"
              strokeWidth="1.8"
            />
            {[-0.55, 0, 0.55].map((f) => (
              <line
                key={f}
                x1={SAGE_CX + f * tier.half}
                y1={railY}
                x2={SAGE_CX + f * tier.half}
                y2={tier.bottom}
                stroke="rgba(20,83,45,.36)"
                strokeWidth="1.3"
              />
            ))}
            {isBase ? (
              <>
                <path
                  d={`M ${SAGE_CX - 13} ${tier.bottom} L ${SAGE_CX - 13} ${
                    tier.bottom - 30
                  } Q ${SAGE_CX} ${tier.bottom - 49} ${SAGE_CX + 13} ${
                    tier.bottom - 30
                  } L ${SAGE_CX + 13} ${tier.bottom} Z`}
                  fill="url(#pd-sage-door)"
                  className="pd-sage-window"
                  stroke="rgba(120,72,16,.45)"
                  strokeWidth="1.2"
                />
                <line
                  x1={SAGE_CX}
                  y1={tier.bottom - 38}
                  x2={SAGE_CX}
                  y2={tier.bottom}
                  stroke="rgba(120,72,16,.38)"
                  strokeWidth="1"
                />
                {[-41, 41].map((dx) => (
                  <rect
                    key={dx}
                    x={SAGE_CX + dx - 9}
                    y={tier.bottom - 48}
                    width="18"
                    height="20"
                    rx="3"
                    fill="url(#pd-sage-door)"
                    className="pd-sage-window"
                    style={{ animationDelay: `${dx === -41 ? -1.1 : -2.4}s` }}
                    stroke="rgba(120,72,16,.35)"
                  />
                ))}
              </>
            ) : (
              <rect
                x={SAGE_CX - Math.max(7, tier.half * 0.32)}
                y={tier.top + Math.max(3, height * 0.24)}
                width={Math.max(14, tier.half * 0.64)}
                height={Math.max(9, height * 0.36)}
                rx="3"
                fill="url(#pd-sage-door)"
                className="pd-sage-window"
                style={{ animationDelay: `${i * 0.55}s` }}
                stroke="rgba(120,72,16,.35)"
                strokeWidth="1"
              />
            )}
          </g>
        );
      })}

      {/* Curved, upturned roofs */}
      {SAGE_TIERS.map((tier, i) => (
        <g key={`roof-${i}`} transform={`translate(${SAGE_CX} ${tier.y}) scale(${tier.s})`}>
          <path
            d={SAGE_ROOF_PATH}
            fill="url(#pd-sage-roof)"
            stroke="rgba(12,58,38,.6)"
            strokeWidth="1.6"
          />
          <line
            x1="-36"
            y1="0"
            x2="36"
            y2="0"
            stroke="#e7c98a"
            strokeWidth="3.4"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d="M -112 25 C -86 36 -58 43 -30 47"
            fill="none"
            stroke="rgba(240,253,244,.17)"
            strokeWidth="2"
          />
          <path
            d="M -62 9 C -48 24 -38 37 -26 47"
            fill="none"
            stroke="rgba(240,253,244,.16)"
            strokeWidth="2"
          />
          <path
            d="M 62 9 C 48 24 38 37 26 47"
            fill="none"
            stroke="rgba(240,253,244,.16)"
            strokeWidth="2"
          />
          <path
            d="M 112 25 C 86 36 58 43 30 47"
            fill="none"
            stroke="rgba(240,253,244,.17)"
            strokeWidth="2"
          />
          <circle cx="-146" cy="18" r="3.6" fill="#efd08f" opacity="0.85" />
          <circle cx="146" cy="18" r="3.6" fill="#efd08f" opacity="0.85" />
        </g>
      ))}

      {/* Golden finial */}
      <g stroke="#d8b36a" fill="none" strokeLinecap="round">
        <line x1={SAGE_CX} y1="56" x2={SAGE_CX} y2="12" strokeWidth="3.2" />
        <ellipse cx={SAGE_CX} cy="46" rx="11" ry="3" strokeWidth="2.2" />
        <ellipse cx={SAGE_CX} cy="37" rx="8.5" ry="2.5" strokeWidth="2" />
        <ellipse cx={SAGE_CX} cy="29" rx="6" ry="2" strokeWidth="1.8" />
      </g>
      <circle cx={SAGE_CX} cy="11" r="4.6" fill="#f1cf86" />

      {/* Lanterns hanging from every eave */}
      {SAGE_TIERS.map((tier, i) =>
        [-1, 1].map((side) => {
          const lx = SAGE_CX + side * 142 * tier.s;
          const ly = tier.y + 21 * tier.s;
          return (
            <g
              key={`lamp-${i}-${side}`}
              className="pd-sage-lamp"
              style={vars({ "--delay": sec(-(i * 0.7 + (side > 0 ? 0.35 : 0))) })}
            >
              <line x1={lx} y1={ly} x2={lx} y2={ly + 8} stroke="rgba(90,62,20,.5)" strokeWidth="1.2" />
              <ellipse cx={lx} cy={ly + 11} rx="4" ry="5.5" fill="#f6c66d" />
              <ellipse cx={lx} cy={ly + 11} rx="2" ry="3.2" fill="#fff3c4" opacity="0.85" />
            </g>
          );
        })
      )}
    </svg>
  );
}

const SAGE_BAMBOO_STALKS = [
  { x: 44, lean: 3.2, baseY: 552, segs: 8, segH: 64, color: "#3f7d54", opacity: 0.64 },
  { x: 88, lean: 2.4, baseY: 558, segs: 9, segH: 59, color: "#4d8e5f", opacity: 0.72 },
  { x: 130, lean: 4.3, baseY: 552, segs: 8, segH: 58, color: "#356f4a", opacity: 0.58 },
];

const SAGE_BAMBOO_LEAVES = [
  { x: 127, y: 132, rot: -24, scale: 0.92, color: "#4f9162" },
  { x: 122, y: 147, rot: 162, scale: 0.82, color: "#3c7d53" },
  { x: 110, y: 180, rot: -36, scale: 0.78, color: "#5a9b6c" },
  { x: 104, y: 202, rot: 148, scale: 0.74, color: "#43845a" },
  { x: 84, y: 160, rot: -16, scale: 0.7, color: "#47895d" },
  { x: 76, y: 188, rot: 196, scale: 0.68, color: "#3a7950" },
  { x: 66, y: 292, rot: -30, scale: 0.64, color: "#508f64" },
  { x: 58, y: 312, rot: 156, scale: 0.62, color: "#3d7e55" },
  { x: 162, y: 214, rot: 18, scale: 0.82, color: "#4a8c60" },
  { x: 156, y: 238, rot: 198, scale: 0.74, color: "#36754d" },
];

function SageBamboo() {
  return (
    <svg
      className="pd-sage-bamboo"
      viewBox="0 0 200 560"
      preserveAspectRatio="xMinYMax meet"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pd-sage-bamboo-stem" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2f6846" />
          <stop offset="0.5" stopColor="#5a9b6b" />
          <stop offset="1" stopColor="#2b6041" />
        </linearGradient>
      </defs>
      <g className="pd-bamboo-sway">
        {SAGE_BAMBOO_STALKS.map((stalk, si) => (
          <g key={si} opacity={stalk.opacity}>
            {range(stalk.segs).map((i) => {
              const x = stalk.x + i * stalk.lean + i * i * 0.11;
              const y = stalk.baseY - i * stalk.segH;
              return (
                <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${stalk.lean * 0.55})`}>
                  <rect
                    x="-4"
                    y={-(stalk.segH - 3)}
                    width="8"
                    height={stalk.segH - 3}
                    rx="3.5"
                    fill="url(#pd-sage-bamboo-stem)"
                  />
                  <line x1="-4.6" y1="0" x2="4.6" y2="0" stroke="#285a3f" strokeWidth="1.8" />
                </g>
              );
            })}
          </g>
        ))}
        {SAGE_BAMBOO_LEAVES.map((leaf, i) => (
          <g key={`leaf-${i}`} transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.rot}) scale(${leaf.scale})`}>
            <path
              d="M 0 0 C 18 -15 48 -13 66 2 C 46 17 18 15 0 0 Z"
              fill={leaf.color}
              opacity="0.86"
            />
            <path d="M 4 0 C 24 -2 44 -1 60 1" fill="none" stroke="rgba(225,252,231,.42)" strokeWidth="1.4" />
          </g>
        ))}
      </g>
    </svg>
  );
}

function SageTea() {
  return (
    <svg
      className="pd-sage-tea"
      viewBox="0 0 230 170"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pd-sage-pot" x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#fbf8ec" />
          <stop offset="0.55" stopColor="#dce8d5" />
          <stop offset="1" stopColor="#a9c4ad" />
        </linearGradient>
      </defs>
      <ellipse cx="112" cy="155" rx="96" ry="9" fill="rgba(20,83,45,.13)" />
      <rect x="28" y="145" width="176" height="6" rx="3" fill="#37654e" opacity="0.55" />
      <rect x="44" y="151" width="8" height="11" rx="2" fill="#37654e" opacity="0.4" />
      <rect x="180" y="151" width="8" height="11" rx="2" fill="#37654e" opacity="0.4" />

      {/* Steam: rising, curling wisps from the spout and cup */}
      <g fill="none" stroke="rgba(255,255,255,.85)" strokeWidth="2.4" strokeLinecap="round" className="pd-sage-steam">
        <path
          className="pd-sage-steam-line"
          d="M 159 86 C 151 74 166 63 158 50 C 152 40 164 31 159 20"
        />
        <path
          className="pd-sage-steam-line"
          d="M 167 89 C 176 78 165 68 171 57 C 175 50 172 43 175 38"
          style={{ animationDelay: "-1.6s" }}
        />
        <path
          className="pd-sage-steam-line"
          d="M 196 124 C 189 114 201 106 195 96 C 190 88 198 82 194 74"
          style={{ animationDelay: "-0.8s" }}
        />
      </g>

      {/* Celadon teapot */}
      <path
        d="M 74 119 C 42 116 42 86 76 90"
        fill="none"
        stroke="#4b6b52"
        strokeWidth="7"
        strokeLinecap="round"
        opacity="0.82"
      />
      <path
        d="M 132 116 C 146 116 152 106 156 94 L 166 90 C 164 110 154 131 134 137 Z"
        fill="url(#pd-sage-pot)"
        stroke="rgba(39,83,56,.58)"
        strokeWidth="1.6"
      />
      <ellipse
        cx="104"
        cy="123"
        rx="41"
        ry="30"
        fill="url(#pd-sage-pot)"
        stroke="rgba(39,83,56,.58)"
        strokeWidth="1.6"
      />
      <path
        d="M 88 131 C 98 120 114 118 125 123 C 116 135 101 139 88 131 Z"
        fill="rgba(47,112,76,.55)"
      />
      <path d="M 93 130 C 101 127 110 124 119 124" fill="none" stroke="rgba(244,255,246,.55)" strokeWidth="1.3" />
      <ellipse cx="104" cy="95" rx="20" ry="5.5" fill="#6d976f" stroke="rgba(39,83,56,.45)" />
      <circle cx="104" cy="88" r="5" fill="#3e6a50" />
      <circle cx="102.5" cy="86.5" r="1.5" fill="rgba(255,255,255,.6)" />

      {/* Small cup and saucer */}
      <ellipse cx="194" cy="151" rx="24" ry="4" fill="rgba(47,94,70,.4)" />
      <path
        d="M 211 135 C 224 135 222 146 209 146"
        fill="none"
        stroke="rgba(56,101,76,.7)"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M 178 131 L 212 131 Q 210 149 195 150 Q 180 149 178 131 Z"
        fill="url(#pd-sage-pot)"
        stroke="rgba(39,83,56,.58)"
        strokeWidth="1.5"
      />
      <ellipse cx="195" cy="132" rx="15" ry="3" fill="#c58e3d" opacity="0.82" />
    </svg>
  );
}

function SageGarden() {
  const r = mulberry32(hashSeed("plannar-sage-garden-v1"));
  const mists = [
    { top: "56%", w: "52vw", h: 86, o: 0.62, dur: 34, delay: -8, dx: "24vw" },
    { top: "68%", w: "46vw", h: 74, o: 0.5, dur: 42, delay: -22, dx: "-18vw" },
    { top: "80%", w: "60vw", h: 96, o: 0.52, dur: 38, delay: -15, dx: "28vw" },
  ];
  const lanterns = range(8).map(() => {
    const s = between(r, 9, 16);
    const dur = between(r, 25, 42);
    return {
      left: between(r, 4, 94),
      s,
      dur,
      delay: -between(r, 0, dur),
      dx: between(r, -50, 50),
      o: between(r, 0.62, 0.95),
    };
  });
  return (
    <>
      <span className="pd-sage-sun" />
      <svg
        className="pd-sage-hills"
        viewBox="0 0 1440 300"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 300 L0 168 C 180 98 330 190 530 146 C 730 104 870 178 1050 138 C 1230 98 1340 140 1440 108 L1440 300 Z"
          fill="#6fae7c"
          opacity="0.24"
        />
        <path
          d="M0 300 L0 222 C 220 176 420 240 650 208 C 880 176 1080 234 1270 200 C 1350 186 1400 196 1440 182 L1440 300 Z"
          fill="#3f805b"
          opacity="0.24"
        />
      </svg>
      <SageBamboo />
      <SagePagoda />
      <SageTea />
      {mists.map((m, i) => (
        <span
          key={`mist-${i}`}
          className={`pd-sage-mist${i > 0 ? " pd-hide-sm" : ""}`}
          style={vars({
            "--top": m.top,
            "--w": m.w,
            "--h": px(m.h),
            "--o": m.o.toFixed(2),
            "--dur": sec(m.dur),
            "--delay": sec(m.delay),
            "--dx": m.dx,
          })}
        />
      ))}
      {lanterns.map((l, i) => (
        <span
          key={`sky-${i}`}
          className={`pd-sage-sky-lantern${i >= 4 ? " pd-hide-sm" : ""}`}
          style={vars({
            "--x": `${l.left.toFixed(1)}%`,
            "--s": px(l.s),
            "--dx": `${l.dx.toFixed(0)}px`,
            "--o": l.o.toFixed(2),
            "--dur": sec(l.dur),
            "--delay": sec(l.delay),
          })}
        />
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Forest — lush undergrowth, ferns, broad leaves, grass and vines     */
/* ------------------------------------------------------------------ */

function FernFrond({
  baseX,
  baseY,
  height,
  lean,
  color,
  colorAlt,
  delay,
  dur,
}: {
  baseX: number;
  baseY: number;
  height: number;
  lean: number;
  color: string;
  colorAlt: string;
  delay: number;
  dur: number;
}) {
  const p0 = [baseX, baseY];
  const p1 = [baseX + lean * 0.18, baseY - height * 0.45];
  const p2 = [baseX + lean * 0.62, baseY - height * 0.86];
  const p3 = [baseX + lean, baseY - height];
  const point = (t: number) => {
    const u = 1 - t;
    return {
      x: u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      y: u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    };
  };
  const tangent = (t: number) => {
    const u = 1 - t;
    return {
      x: 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]),
      y: 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]),
    };
  };
  const maxLeaf = Math.max(24, height * 0.34);
  const leaflets: ReactNode[] = [];
  for (let i = 0; i < 11; i++) {
    const t = 0.1 + i * 0.076;
    const p = point(t);
    const d = tangent(t);
    const angle = (Math.atan2(d.y, d.x) * 180) / Math.PI;
    const profile = Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.08)) * (1 - t * 0.24);
    const len = maxLeaf * profile;
    for (const side of [-1, 1]) {
      const rot = angle + side * 57;
      leaflets.push(
        <ellipse
          key={`${i}-${side}`}
          cx="0"
          cy="0"
          rx={(len * 0.56).toFixed(1)}
          ry={(len * 0.17).toFixed(1)}
          transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${rot.toFixed(1)}) translate(${(
            len * 0.5
          ).toFixed(1)} 0)`}
          fill={(i + (side > 0 ? 1 : 0)) % 3 === 0 ? colorAlt : color}
          opacity="0.8"
        />
      );
    }
  }
  return (
    <g
      className="pd-plant"
      style={vars({
        "--ox": px(baseX),
        "--oy": px(baseY),
        "--delay": sec(delay),
        "--dur": sec(dur),
      })}
    >
      <path
        d={`M ${p0[0]} ${p0[1]} C ${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]} ${p3[0]} ${p3[1]}`}
        fill="none"
        stroke={color}
        strokeWidth="3.2"
        strokeLinecap="round"
        opacity="0.75"
      />
      {leaflets}
    </g>
  );
}

function BroadLeaf({
  x,
  y,
  len,
  width,
  rot,
  color,
  vein,
  delay = 0,
  dur = 9,
}: {
  x: number;
  y: number;
  len: number;
  width: number;
  rot: number;
  color: string;
  vein: string;
  delay?: number;
  dur?: number;
}) {
  return (
    <g
      className="pd-plant"
      style={vars({
        "--ox": px(x),
        "--oy": px(y),
        "--delay": sec(delay),
        "--dur": sec(dur),
      })}
    >
      <g transform={`translate(${x} ${y}) rotate(${rot})`}>
        <path
          d={`M 0 0 C ${width} ${-len * 0.28} ${width * 0.82} ${-len * 0.72} 0 ${-len} C ${
            -width * 0.82
          } ${-len * 0.72} ${-width} ${-len * 0.28} 0 0 Z`}
          fill={color}
          opacity="0.78"
        />
        <path
          d={`M 0 -4 L 0 ${-len * 0.92}`}
          stroke={vein}
          strokeWidth="1.6"
          opacity="0.5"
        />
        {[-1, 1].map((side) => (
          <path
            key={side}
            d={`M 0 ${-len * 0.38} Q ${side * width * 0.4} ${-len * 0.52} ${
              side * width * 0.62
            } ${-len * 0.7}`}
            fill="none"
            stroke={vein}
            strokeWidth="1.2"
            opacity="0.38"
          />
        ))}
      </g>
    </g>
  );
}

const FOREST_GRASS_COLORS = [
  "#2f8150",
  "#3e9762",
  "#59aa72",
  "#74bd84",
  "#237047",
  "#8ccb95",
];

function GrassTuft({
  x,
  y,
  count,
  spread,
  height,
  delay,
  dur,
}: {
  x: number;
  y: number;
  count: number;
  spread: number;
  height: number;
  delay: number;
  dur: number;
}) {
  const r = mulberry32(hashSeed(`plannar-grass-${x}-${y}`));
  return (
    <g
      className="pd-plant"
      style={vars({
        "--ox": px(x),
        "--oy": px(y),
        "--delay": sec(delay),
        "--dur": sec(dur),
      })}
    >
      {range(count).map((i) => {
        const a = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
        const h = height * between(r, 0.55, 1);
        const bend = a * spread + between(r, -spread * 0.24, spread * 0.24);
        const baseX = x + a * spread * 0.24 + between(r, -5, 5);
        const tipX = baseX + bend;
        const tipY = y - h;
        const w = between(r, 2.8, 5.5);
        const d = `M ${(baseX - w).toFixed(1)} ${y} Q ${(baseX + bend * 0.12).toFixed(1)} ${(
          y -
          h * 0.56
        ).toFixed(1)} ${tipX.toFixed(1)} ${tipY.toFixed(1)} Q ${(baseX + w).toFixed(1)} ${(
          y -
          h * 0.44
        ).toFixed(1)} ${baseX.toFixed(1)} ${y} Z`;
        return (
          <path
            key={i}
            d={d}
            fill={pick(r, FOREST_GRASS_COLORS)}
            opacity={between(r, 0.5, 0.84).toFixed(2)}
          />
        );
      })}
    </g>
  );
}

function ForestFloor() {
  return (
    <svg
      className="pd-forest-floor"
      viewBox="0 0 1440 300"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
    >
      <path
        d="M 0 300 L 0 228 C 110 190 212 236 320 214 C 470 182 560 228 700 214 C 850 198 940 236 1080 214 C 1200 194 1330 222 1440 200 L 1440 300 Z"
        fill="#2f7d4a"
        opacity="0.22"
      />
      <path
        d="M 0 300 L 0 260 C 160 224 300 270 470 250 C 650 228 800 266 960 250 C 1130 232 1290 260 1440 240 L 1440 300 Z"
        fill="#1f6b3f"
        opacity="0.24"
      />
      <FernFrond baseX={66} baseY={304} height={228} lean={-58} color="#1f6b45" colorAlt="#3f9564" delay={0} dur={8.6} />
      <FernFrond baseX={252} baseY={304} height={186} lean={64} color="#287a4f" colorAlt="#57ab72" delay={1.1} dur={9.4} />
      <FernFrond baseX={1178} baseY={304} height={208} lean={-52} color="#1e6b45" colorAlt="#3f9564" delay={0.5} dur={9.1} />
      <FernFrond baseX={1362} baseY={304} height={232} lean={54} color="#27774d" colorAlt="#58ad74" delay={1.5} dur={8.3} />
      <FernFrond baseX={474} baseY={302} height={128} lean={-44} color="#35885a" colorAlt="#69b782" delay={0.9} dur={9.8} />
      <FernFrond baseX={1016} baseY={302} height={142} lean={48} color="#2f8255" colorAlt="#63b27d" delay={1.8} dur={9.0} />
      <BroadLeaf x={34} y={296} len={170} width={58} rot={-40} color="#2d8657" vein="#d9fbe3" delay={0.4} dur={8.8} />
      <BroadLeaf x={106} y={300} len={122} width={44} rot={-8} color="#3a9763" vein="#e7fdee" delay={1.4} dur={9.6} />
      <BroadLeaf x={1408} y={296} len={166} width={56} rot={38} color="#2a8253" vein="#d9fbe3" delay={0.8} dur={9.1} />
      <BroadLeaf x={1336} y={300} len={120} width={42} rot={12} color="#429d68" vein="#e7fdee" delay={1.8} dur={8.4} />
      <BroadLeaf x={626} y={302} len={94} width={35} rot={22} color="#399262" vein="#e1fce9" delay={1.2} dur={10.2} />
      <BroadLeaf x={866} y={302} len={106} width={39} rot={-24} color="#348b5c" vein="#e1fce9" delay={2.1} dur={9.5} />
      <GrassTuft x={18} y={304} count={7} spread={34} height={105} delay={0.2} dur={8.2} />
      <GrassTuft x={190} y={304} count={7} spread={40} height={88} delay={1.3} dur={9.4} />
      <GrassTuft x={372} y={304} count={6} spread={32} height={78} delay={0.6} dur={10.1} />
      <GrassTuft x={566} y={304} count={7} spread={38} height={92} delay={1.9} dur={8.8} />
      <GrassTuft x={742} y={304} count={6} spread={30} height={72} delay={0.9} dur={9.7} />
      <GrassTuft x={914} y={304} count={7} spread={36} height={90} delay={1.6} dur={8.5} />
      <GrassTuft x={1092} y={304} count={6} spread={30} height={76} delay={0.3} dur={9.9} />
      <GrassTuft x={1266} y={304} count={7} spread={38} height={94} delay={1.1} dur={9.2} />
      <GrassTuft x={1428} y={304} count={7} spread={34} height={108} delay={2.0} dur={8.7} />
    </svg>
  );
}

const FOREST_VINES = [
  { d: "M 36 -12 C 52 78 132 108 158 186 C 176 242 214 276 276 288", w: 4.2, c: "#37774f" },
  { d: "M -8 58 C 64 100 78 178 134 222 C 172 250 190 296 188 344", w: 3.6, c: "#42895b" },
  { d: "M 186 24 C 236 72 300 80 370 62", w: 3.8, c: "#34734c" },
  { d: "M 250 12 C 262 86 312 120 344 170", w: 3.4, c: "#448c5e" },
];

const FOREST_VINE_LEAVES = [
  { x: 52, y: 70, rot: 28, s: 0.92, c: "#347a52" },
  { x: 96, y: 104, rot: 24, s: 0.86, c: "#469160" },
  { x: 134, y: 136, rot: 42, s: 0.82, c: "#2f724b" },
  { x: 154, y: 184, rot: 18, s: 0.84, c: "#4a9764" },
  { x: 150, y: 178, rot: 164, s: 0.72, c: "#397e54" },
  { x: 186, y: 236, rot: -18, s: 0.76, c: "#3f8759" },
  { x: 216, y: 266, rot: 24, s: 0.72, c: "#4c9966" },
  { x: 262, y: 286, rot: 44, s: 0.66, c: "#34784f" },
  { x: 56, y: 100, rot: -40, s: 0.82, c: "#3e8558" },
  { x: 72, y: 156, rot: 24, s: 0.8, c: "#4a9764" },
  { x: 94, y: 194, rot: 38, s: 0.78, c: "#33754d" },
  { x: 124, y: 226, rot: -16, s: 0.8, c: "#448d5d" },
  { x: 152, y: 270, rot: 30, s: 0.72, c: "#398055" },
  { x: 184, y: 316, rot: 8, s: 0.7, c: "#4a9764" },
  { x: 218, y: 70, rot: 14, s: 0.76, c: "#3c8357" },
  { x: 266, y: 80, rot: -24, s: 0.78, c: "#4a9664" },
  { x: 312, y: 72, rot: 18, s: 0.7, c: "#367b51" },
  { x: 282, y: 126, rot: 36, s: 0.74, c: "#438c5c" },
  { x: 318, y: 154, rot: 24, s: 0.68, c: "#4c9966" },
  { x: 344, y: 196, rot: 12, s: 0.6, c: "#387e54" },
];

function ForestVines({ side, delay = 0 }: { side: "left" | "right"; delay?: number }) {
  return (
    <svg
      className={`pd-forest-vines pd-forest-vines-${side}`}
      viewBox="0 0 360 360"
      preserveAspectRatio="xMinYMin meet"
      aria-hidden="true"
    >
      <g className="pd-forest-vines-sway" style={vars({ "--delay": sec(delay) })}>
        {FOREST_VINES.map((vine, i) => (
          <path
            key={i}
            d={vine.d}
            fill="none"
            stroke={vine.c}
            strokeWidth={vine.w}
            strokeLinecap="round"
            opacity="0.8"
          />
        ))}
        {FOREST_VINE_LEAVES.map((leaf, i) => (
          <g
            key={i}
            transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.rot}) scale(${leaf.s})`}
          >
            <path
              d="M 0 0 C 20 -18 54 -16 76 2 C 54 20 20 18 0 0 Z"
              fill={leaf.c}
              opacity="0.84"
            />
            <path
              d="M 5 0 C 28 -3 52 -2 69 1"
              fill="none"
              stroke="rgba(225,252,231,.4)"
              strokeWidth="1.4"
            />
          </g>
        ))}
      </g>
    </svg>
  );
}

function ForestVinesPair() {
  return (
    <>
      <ForestVines side="left" delay={0} />
      <ForestVines side="right" delay={-3.4} />
    </>
  );
}

const LAVENDER_BRANCHES: { d: string; w: number; dur: number; delay: number }[] = [
  { d: "M 120 766 C 132 692 108 632 130 564 C 148 502 180 464 196 406", w: 34, dur: 2.1, delay: 0 },
  { d: "M 112 766 C 92 752 66 750 40 758", w: 13, dur: 0.9, delay: 0.2 },
  { d: "M 128 766 C 166 752 200 748 238 756", w: 11, dur: 0.9, delay: 0.26 },
  { d: "M 132 566 C 94 508 58 466 42 398 C 30 346 44 292 66 246", w: 22, dur: 1.8, delay: 0.45 },
  { d: "M 66 246 C 40 214 24 178 22 140", w: 10, dur: 1.2, delay: 0.95 },
  { d: "M 66 246 C 94 210 128 184 168 166", w: 11, dur: 1.25, delay: 1.0 },
  { d: "M 46 408 C 72 352 104 316 150 288", w: 10, dur: 1.2, delay: 0.85 },
  { d: "M 42 398 C 58 372 82 344 112 330", w: 7, dur: 1.0, delay: 1.05 },
  { d: "M 160 478 C 182 400 202 340 232 280 C 254 236 280 196 312 156", w: 19, dur: 1.9, delay: 0.62 },
  { d: "M 232 280 C 210 258 186 234 164 212", w: 8, dur: 1.1, delay: 1.1 },
  { d: "M 190 412 C 236 356 298 322 364 300 C 410 286 454 272 500 242", w: 20, dur: 1.9, delay: 0.72 },
  { d: "M 258 268 C 296 222 340 192 394 174", w: 12, dur: 1.4, delay: 1.05 },
  { d: "M 360 302 C 386 252 422 214 468 188", w: 11, dur: 1.35, delay: 1.15 },
  { d: "M 420 282 C 458 304 492 324 526 352", w: 9, dur: 1.2, delay: 1.2 },
  { d: "M 288 332 C 278 374 288 414 318 450", w: 9, dur: 1.25, delay: 1.1 },
  { d: "M 302 346 C 348 372 400 388 446 388", w: 8, dur: 1.15, delay: 1.2 },
  { d: "M 196 406 C 170 378 142 352 108 332", w: 8, dur: 1.05, delay: 0.95 },
  { d: "M 132 616 C 196 590 264 580 334 596 C 384 608 424 626 468 652", w: 14, dur: 1.6, delay: 0.8 },
  { d: "M 196 606 C 192 556 200 520 222 490", w: 7, dur: 1.1, delay: 1.1 },
  { d: "M 290 588 C 300 548 320 522 340 500", w: 7, dur: 1.05, delay: 1.2 },
  { d: "M 400 624 C 408 600 420 586 436 576", w: 5.5, dur: 0.9, delay: 1.3 },
];

const LAVENDER_CLUSTERS: { x: number; y: number; r: number; n: number }[] = [
  { x: 28, y: 150, r: 34, n: 4 },
  { x: 70, y: 246, r: 40, n: 5 },
  { x: 112, y: 330, r: 36, n: 4 },
  { x: 48, y: 398, r: 32, n: 4 },
  { x: 160, y: 168, r: 42, n: 5 },
  { x: 206, y: 214, r: 40, n: 5 },
  { x: 152, y: 286, r: 42, n: 5 },
  { x: 244, y: 300, r: 46, n: 6 },
  { x: 312, y: 158, r: 44, n: 5 },
  { x: 294, y: 224, r: 46, n: 6 },
  { x: 356, y: 256, r: 46, n: 6 },
  { x: 392, y: 174, r: 40, n: 5 },
  { x: 468, y: 188, r: 40, n: 5 },
  { x: 498, y: 244, r: 34, n: 4 },
  { x: 440, y: 286, r: 40, n: 5 },
  { x: 372, y: 350, r: 38, n: 4 },
  { x: 444, y: 386, r: 36, n: 4 },
  { x: 512, y: 368, r: 34, n: 4 },
  { x: 318, y: 436, r: 38, n: 4 },
  { x: 242, y: 398, r: 36, n: 4 },
  { x: 120, y: 430, r: 32, n: 3 },
  { x: 334, y: 570, r: 36, n: 4 },
  { x: 412, y: 616, r: 38, n: 4 },
  { x: 468, y: 650, r: 30, n: 3 },
  { x: 196, y: 510, r: 34, n: 4 },
  { x: 88, y: 540, r: 30, n: 3 },
];

const LAVENDER_SPRIGS: { x: number; y: number; cx: number; cy: number; ex: number; ey: number }[] = [
  { x: 26, y: 158, cx: 12, cy: 212, ex: 16, ey: 266 },
  { x: 72, y: 264, cx: 92, cy: 316, ex: 88, ey: 372 },
  { x: 120, y: 344, cx: 108, cy: 394, ex: 122, ey: 442 },
  { x: 44, y: 400, cx: 18, cy: 438, ex: 24, ey: 482 },
  { x: 174, y: 188, cx: 208, cy: 236, ex: 202, ey: 290 },
  { x: 264, y: 318, cx: 242, cy: 366, ex: 252, ey: 424 },
  { x: 340, y: 172, cx: 360, cy: 222, ex: 350, ey: 276 },
  { x: 388, y: 298, cx: 422, cy: 344, ex: 414, ey: 400 },
  { x: 486, y: 254, cx: 514, cy: 292, ex: 504, ey: 340 },
  { x: 532, y: 368, cx: 548, cy: 414, ex: 538, ey: 462 },
  { x: 454, y: 394, cx: 482, cy: 434, ex: 470, ey: 482 },
  { x: 336, y: 584, cx: 366, cy: 628, ex: 352, ey: 682 },
  { x: 420, y: 630, cx: 446, cy: 672, ex: 430, ey: 722 },
  { x: 228, y: 530, cx: 250, cy: 574, ex: 238, ey: 624 },
];

function LavenderTree() {
  const r = mulberry32(hashSeed("plannar-lavender-tree-v1"));
  const blossoms: { x: number; y: number; s: number; rot: number; delay: number }[] = [];
  for (const cluster of LAVENDER_CLUSTERS) {
    for (let i = 0; i < cluster.n; i++) {
      const angle = r() * Math.PI * 2;
      const radius = Math.sqrt(r()) * cluster.r;
      const x = Math.min(552, Math.max(8, cluster.x + Math.cos(angle) * radius));
      const y = Math.min(736, Math.max(14, cluster.y + Math.sin(angle) * radius * 0.82));
      const order = (cluster.x / 560) * 1.4 + Math.max(0, cluster.y - 120) / 720 * 0.9;
      const delay = Math.min(4.8, 1.05 + order + r() * 0.45);
      blossoms.push({
        x,
        y,
        s: 0.58 + r() * 0.46,
        rot: r() * 360,
        delay,
      });
    }
  }
  const sprigBuds = LAVENDER_SPRIGS.map((s, idx) => {
    const buds = range(7).map((j) => {
      const t = 0.2 + j * 0.13;
      const u = 1 - t;
      const x = u * u * s.x + 2 * u * t * s.cx + t * t * s.ex;
      const y = u * u * s.y + 2 * u * t * s.cy + t * t * s.ey;
      const tx = 2 * u * (s.cx - s.x) + 2 * t * (s.ex - s.cx);
      const ty = 2 * u * (s.cy - s.y) + 2 * t * (s.ey - s.cy);
      const ang = (Math.atan2(ty, tx) * 180) / Math.PI - 90;
      return {
        x,
        y,
        ang,
        rx: 4.4 + (j / 6) * 1.6,
        ry: 6.6 + (j / 6) * 2.4,
        c: (j + idx) % 3 === 0 ? "#c4b5fd" : (j + idx) % 3 === 1 ? "#a78bfa" : "#ddd6fe",
      };
    });
    return { s, buds, delay: 2.2 + (idx % 5) * 0.42 };
  });
  const sprigPath = (s: (typeof LAVENDER_SPRIGS)[number]) =>
    `M ${s.x} ${s.y} Q ${s.cx} ${s.cy} ${s.ex} ${s.ey}`;
  return (
    <svg
      className="pd-lavender-tree"
      viewBox="0 0 560 760"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="pd-lavender-bark"
          gradientUnits="userSpaceOnUse"
          x1="70"
          y1="760"
          x2="490"
          y2="100"
        >
          <stop offset="0" stopColor="#4c3a69" />
          <stop offset="0.5" stopColor="#6b5594" />
          <stop offset="1" stopColor="#8c76b8" />
        </linearGradient>
        <radialGradient id="pd-lavender-petal-a" cx="40%" cy="35%" r="75%">
          <stop offset="0" stopColor="#f5f0ff" />
          <stop offset="0.45" stopColor="#d8c8ff" />
          <stop offset="1" stopColor="#a78bfa" />
        </radialGradient>
        <radialGradient id="pd-lavender-petal-b" cx="40%" cy="35%" r="75%">
          <stop offset="0" stopColor="#fbf5ff" />
          <stop offset="0.5" stopColor="#e4d4ff" />
          <stop offset="1" stopColor="#c4a5fb" />
        </radialGradient>
        <g id="pd-lavender-blossom-shape">
          {[0, 72, 144, 216, 288].map((angle, i) => (
            <ellipse
              key={angle}
              cx="7.5"
              cy="0"
              rx="7.2"
              ry="4.6"
              transform={`rotate(${angle})`}
              fill={`url(#pd-lavender-petal-${i % 2 === 0 ? "a" : "b"})`}
              opacity="0.96"
            />
          ))}
          <circle r="2.7" fill="#fef3c7" />
          <circle r="1.1" fill="#c084fc" />
        </g>
      </defs>
      <g className="pd-lavender-sway">
        {LAVENDER_BRANCHES.map((branch, i) => (
          <path
            key={i}
            className="pd-lavender-branch"
            pathLength={1}
            d={branch.d}
            strokeWidth={branch.w}
            style={vars({ "--dur": sec(branch.dur), "--delay": sec(branch.delay) })}
          />
        ))}
        <g className="pd-lavender-sprigs">
          {sprigBuds.map(({ s, buds, delay }, i) => (
            <g
              key={`sprig-${i}`}
              className="pd-lavender-sprig"
              style={vars({ "--delay": sec(delay) })}
            >
              <path d={sprigPath(s)} fill="none" stroke="#8068ab" strokeWidth="2.4" strokeLinecap="round" />
              {buds.map((b, j) => (
                <ellipse
                  key={j}
                  cx="0"
                  cy="0"
                  rx={b.rx.toFixed(1)}
                  ry={b.ry.toFixed(1)}
                  fill={b.c}
                  transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) rotate(${b.ang.toFixed(1)})`}
                  opacity="0.92"
                />
              ))}
            </g>
          ))}
        </g>
        {blossoms.map((b, i) => (
          <g key={i} transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})`}>
            <g className="pd-lavender-bloom" style={vars({ "--delay": sec(b.delay) })}>
              <use
                href="#pd-lavender-blossom-shape"
                transform={`rotate(${b.rot.toFixed(0)}) scale(${b.s.toFixed(2)})`}
              />
            </g>
          </g>
        ))}
      </g>
    </svg>
  );
}


function buildScene(theme: BackdropThemeId): ReactNode {
  // Deterministic per theme: the scene looks the same on every visit.
  const r = mulberry32(hashSeed(`plannar-${theme}-v1`));
  switch (theme) {
    case "paper":
      return buildPaper(r);
    case "slate":
      return buildSlate(r);
    case "sage":
      return buildSage(r);
    case "dune":
      return buildDune(r);
    case "night":
      return buildNight(r);
    case "sakura":
      return buildSakura(r);
    case "neon":
      return buildNeon(r);
    case "forest":
      return buildForest(r);
    case "lavender":
      return buildLavender(r);
  }
}

export function ThemeBackdrop() {
  const theme = useUIStore((state) => state.theme);
  const ambientMotion = useUIStore((state) => state.ambientMotion);

  const active: BackdropThemeId = (BACKDROP_THEME_IDS as readonly string[]).includes(theme)
    ? (theme as BackdropThemeId)
    : "paper";

  const scene = useMemo(() => buildScene(active), [active]);

  // Lets CSS frost the cards while ambience is on (see theme-backdrop.css).
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.ambient = ambientMotion ? "on" : "off";
    return () => {
      delete root.dataset.ambient;
    };
  }, [ambientMotion]);

  return (
    <div
      className="theme-backdrop"
      data-theme={active}
      data-motion={ambientMotion ? "on" : "off"}
      aria-hidden="true"
    >
      <div key={active} className="pd-scene">
        {scene}
      </div>
    </div>
  );
}
