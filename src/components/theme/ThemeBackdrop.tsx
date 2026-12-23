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
      {range(30).map((i) => {
        const [c1, c2] = pick(r, palette);
        // A few larger, softer petals sit "closer to the camera".
        const foreground = i < 4;
        const w = foreground ? between(r, 20, 28) : between(r, 10, 19);
        const dur = foreground ? between(r, 10, 16) : between(r, 9, 20);
        return (
          <FallingItem
            key={i}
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
            o={foreground ? between(r, 0.42, 0.55) : between(r, 0.68, 0.95)}
            blur={foreground ? between(r, 1.2, 2.2) : 0}
            petal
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
      {range(18).map((i) => {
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
      {range(18).map((i) => (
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
    </>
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
