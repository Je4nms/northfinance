// Vídeo vertical (Stories / WhatsApp): abertura, simulação com as letras enchendo e final.
import { useLayoutEffect, useRef, useState } from "react";
import { AbsoluteFill, Audio, Easing, Img, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadSerif } from "@remotion/google-fonts/InstrumentSerif";
import { A, B, GOALS, drawLiquid, simulate } from "./liquid";

const inter = loadInter("normal", { weights: ["500", "600", "700", "800"], subsets: ["latin"] });
const serif = loadSerif("italic", { weights: ["400"], subsets: ["latin"] });

export const STORIES_FRAMES = 495;
const BG = "#f6f7fb", FG = "#0f172a", MUTED = "#5b6475";
const brl = (v: number) => "R$ " + Math.round(v).toLocaleString("pt-BR");
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const smooth = Easing.bezier(0.45, 0, 0.2, 1);

// Roteiro: quanto guarda por mês e por quanto tempo, quadro a quadro
const DRAG_START = 105, DRAG_END = 170, TAP = 252;
const monthlyRaw = (f: number) => interpolate(f, [DRAG_START, DRAG_END], [200, 500], { ...clamp, easing: smooth });
const monthlyAt = (f: number) => Math.round(monthlyRaw(f) / 50) * 50;
const monthsAt = (f: number) => (f >= TAP + 4 ? 24 : 12);
const totalAt = (f: number) => monthlyAt(f) * monthsAt(f);

// Tudo é desenhado numa tela de 360×640 e ampliado 3×, para ficar 1080×1920
const S = 3;

export const Stories = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [handle] = useState(() => delayRender("fontes"));
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    Promise.all([inter.waitUntilDone(), serif.waitUntilDone()]).then(() => { setReady(true); continueRender(handle); });
  }, [handle]);

  const sim = simulate(frame, fps, totalAt);
  useLayoutEffect(() => {
    if (ready && canvas.current) drawLiquid(canvas.current, sim, (frame / fps) * 1000, BG);
  });

  const g = GOALS[sim.cur];
  const months = monthsAt(frame);
  const m = monthlyAt(frame);
  const thumbP = (monthlyRaw(frame) - 50) / 950;

  // Dedo: aparece na barrinha, arrasta, vai até "2 anos" e toca
  const sliderLeft = 34, sliderW = 292, sliderY = 473, chipY = 529, chip2X = 279;
  const thumbX = sliderLeft + 15 + (sliderW - 30) * thumbP;
  const toChip = interpolate(frame, [228, 248], [0, 1], { ...clamp, easing: smooth });
  const dotX = interpolate(toChip, [0, 1], [thumbX, chip2X]);
  const dotY = interpolate(toChip, [0, 1], [sliderY, chipY]);
  const dotO = frame < 228 ? interpolate(frame, [92, 102, 176, 186], [0, 1, 1, 0], clamp) : interpolate(frame, [228, 240, 266, 278], [0, 1, 1, 0], clamp);
  const press = frame >= TAP && frame < TAP + 10 ? 1 - Math.sin(((frame - TAP) / 10) * Math.PI) * 0.18 : 1;
  const rip = interpolate(frame, [TAP, TAP + 18], [0, 1], clamp);

  // Abertura e final
  const introOut = interpolate(frame, [62, 78], [0, 1], { ...clamp, easing: smooth });
  const outroIn = interpolate(frame, [418, 438], [0, 1], { ...clamp, easing: smooth });
  const pop = (start: number) => spring({ frame: frame - start, fps, config: { damping: 14, stiffness: 120 } });

  const ok = sim.fill >= 1;
  return (
    <AbsoluteFill style={{ background: BG, fontFamily: inter.fontFamily, color: FG }}>
      <Audio src={staticFile("trilha.wav")} volume={(f) => interpolate(f, [0, 10, STORIES_FRAMES - 40, STORIES_FRAMES], [0, 0.9, 0.9, 0], clamp)} />
      <div style={{ width: 360, height: 640, transform: `scale(${S})`, transformOrigin: "0 0", position: "relative", overflow: "hidden" }}>
        {/* Brilhos de fundo */}
        <div style={{ position: "absolute", inset: "-20% -30% auto", height: 520, opacity: 0.3, filter: "blur(10px)", background: `radial-gradient(closest-side, ${A}88, transparent) 10% 10% / 420px 420px no-repeat, radial-gradient(closest-side, ${B}77, transparent) 95% 40% / 380px 380px no-repeat` }} />

        {/* Simulação */}
        <div style={{ position: "absolute", inset: 0, padding: "70px 18px 0" }}>
          <h1 style={{ margin: 0, textAlign: "center", fontSize: 27, lineHeight: 1.04, letterSpacing: "-.04em", fontWeight: 800 }}>
            Quanto dá pra juntar<br />
            <span style={{ background: `linear-gradient(100deg, ${A}, ${B})`, WebkitBackgroundClip: "text", color: "transparent" }}>guardando todo mês?</span>
          </h1>
          <div style={{ textAlign: "center", marginTop: 12 }}>
            <div style={{ fontSize: 13, color: MUTED, fontWeight: 600 }}>{months === 24 ? "Em 2 anos" : "Em 1 ano"}</div>
            <div style={{ fontSize: 36, fontWeight: 700, letterSpacing: "-.035em", fontVariantNumeric: "tabular-nums" }}>{brl(Math.round(sim.shown / 10) * 10)}</div>
          </div>
          <canvas ref={canvas} width={1080} height={495} style={{ display: "block", width: 360, height: 165, margin: "0 -18px" }} />
          <div style={{ textAlign: "center", margin: "-6px 0 12px" }}>
            <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: ".16em", textTransform: "uppercase", color: MUTED }}>Meta {sim.cur + 1} de 4 · {g.n}</div>
            <div style={{ marginTop: 6, fontSize: 15, fontWeight: 700, ...(ok ? { background: `linear-gradient(100deg, ${A}, ${B})`, WebkitBackgroundClip: "text", color: "transparent" } : {}) }}>
              {ok ? "✓ Conquistado" : `${Math.floor(sim.fill * 100)}% · faltam ${brl(g.p - sim.shown)}`}
            </div>
          </div>
          <div style={{ background: "#fff", border: "1px solid rgb(15 23 42 / .08)", borderRadius: 24, padding: "14px 16px", boxShadow: "0 20px 40px -30px rgb(15 23 42 / .35)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ color: MUTED, fontWeight: 600, fontSize: 15 }}>Guardando por mês</span>
              <b style={{ fontSize: 24, letterSpacing: "-.02em", fontVariantNumeric: "tabular-nums" }}>{brl(m)}</b>
            </div>
            <div style={{ position: "relative", height: 8, borderRadius: 9, margin: "16px 0 6px", background: "#e6e9f0" }}>
              <div style={{ position: "absolute", inset: 0, width: `${thumbP * 100}%`, borderRadius: 9, background: `linear-gradient(90deg, ${A}, ${B})` }} />
              <div style={{ position: "absolute", top: -11, left: `calc(${thumbP * 100}% - ${thumbP * 30}px)`, width: 30, height: 30, borderRadius: 99, background: "#fff", boxShadow: "0 0 0 1px rgb(15 23 42 / .1), 0 6px 14px -4px rgb(15 23 42 / .35)" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: MUTED }}><span>R$ 50</span><span>R$ 1.000</span></div>
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              {[6, 12, 24].map((v) => (
                <div key={v} style={{ flex: 1, textAlign: "center", padding: "9px 0", borderRadius: 14, fontWeight: 700, fontSize: 15, border: "1px solid rgb(15 23 42 / .08)", background: v === months ? FG : "#f3f5f9", color: v === months ? "#fff" : FG }}>
                  {v === 6 ? "6 meses" : v === 12 ? "1 ano" : "2 anos"}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Dedo e o círculo do toque */}
        <div style={{ position: "absolute", left: chip2X - 21, top: chipY - 21, width: 42, height: 42, borderRadius: 99, border: `2px solid ${A}`, opacity: frame >= TAP ? 1 - rip : 0, transform: `scale(${1 + rip * 1.6})` }} />
        <div style={{ position: "absolute", left: dotX - 21, top: dotY - 21, width: 42, height: 42, borderRadius: 99, background: "rgb(15 23 42 / .22)", border: "2px solid rgb(255 255 255 / .9)", boxShadow: "0 6px 18px rgb(15 23 42 / .25)", opacity: dotO, transform: `scale(${press})` }} />

        {/* Abertura */}
        <Cover style={{ transform: `translateY(${-introOut * 100}%)` }}>
          <Img src={staticFile("logo.svg")} style={{ width: 76, height: 76, borderRadius: 22, boxShadow: "0 20px 40px -10px rgb(0 0 0 / .4)", transform: `scale(${pop(4)})` }} />
          <div style={{ fontSize: 22, letterSpacing: "-.02em", opacity: pop(10) }}><b style={{ fontWeight: 800 }}>North</b>Finance</div>
          <div style={{ fontFamily: serif.fontFamily, fontStyle: "italic", fontSize: 58, lineHeight: 0.98 }}>
            {["Quanto dá", "pra juntar?"].map((line, i) => (
              <div key={line} style={{ opacity: pop(16 + i * 7), transform: `translateY(${(1 - pop(16 + i * 7)) * 30}px)` }}>{line}</div>
            ))}
          </div>
        </Cover>

        {/* Final */}
        <Cover style={{ transform: `translateY(${(1 - outroIn) * 100}%)` }}>
          <Img src={staticFile("logo.svg")} style={{ width: 76, height: 76, borderRadius: 22, boxShadow: "0 20px 40px -10px rgb(0 0 0 / .4)", transform: `scale(${pop(430)})` }} />
          <div style={{ fontFamily: serif.fontFamily, fontStyle: "italic", fontSize: 58, lineHeight: 0.98 }}>
            {["Simule a", "sua meta"].map((line, i) => (
              <div key={line} style={{ opacity: pop(436 + i * 7), transform: `translateY(${(1 - pop(436 + i * 7)) * 30}px)` }}>{line}</div>
            ))}
          </div>
          <div style={{ fontSize: 22, letterSpacing: "-.02em", opacity: pop(452) }}><b style={{ fontWeight: 800 }}>North</b>Finance</div>
          <div style={{ fontSize: 15, fontWeight: 600, padding: "8px 16px", borderRadius: 99, background: "rgb(255 255 255 / .16)", border: "1px solid rgb(255 255 255 / .3)", opacity: pop(460) }}>Leva 10 segundos</div>
        </Cover>
      </div>
    </AbsoluteFill>
  );
};

export function Cover({ children, style }: { children: React.ReactNode; style: React.CSSProperties }) {
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, textAlign: "center", color: "#fff", padding: 30,
      background: `radial-gradient(120% 80% at 20% 10%, #2b5ff0, transparent 60%), radial-gradient(120% 80% at 90% 100%, ${B}, transparent 60%), #0f2a8a`, ...style }}>
      {children}
    </div>
  );
}
