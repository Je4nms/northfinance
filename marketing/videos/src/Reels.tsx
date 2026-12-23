// Reels: o simulador do app (meta em vidro 3D) dentro de um celular, com legendas e trilha.
import { useLayoutEffect, useRef, useState } from "react";
import { AbsoluteFill, Audio, Easing, Img, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadSerif } from "@remotion/google-fonts/InstrumentSerif";
import { A, B } from "./liquid";
import { GOALS3D, createGoalScene, simulate3D } from "./goal3d";
import { Cover } from "./Stories";

const inter = loadInter("normal", { weights: ["500", "600", "700", "800"], subsets: ["latin"] });
const serif = loadSerif("italic", { weights: ["400"], subsets: ["latin"] });

export const REELS_FRAMES = 540;
const BG = "#f6f7fb", FG = "#0f172a", MUTED = "#5b6475";
const brl = (v: number) => "R$ " + Math.round(v).toLocaleString("pt-BR");
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const smooth = Easing.bezier(0.45, 0, 0.2, 1);

// Roteiro
const DRAG_START = 100, DRAG_END = 205, TAP = 300;
const monthlyRaw = (f: number) => interpolate(f, [DRAG_START, DRAG_END], [100, 500], { ...clamp, easing: smooth });
const monthlyAt = (f: number) => Math.round(monthlyRaw(f) / 50) * 50;
const monthsAt = (f: number) => (f >= TAP + 4 ? 24 : 12);
const totalAt = (f: number) => monthlyAt(f) * monthsAt(f);

const S = 3; // tela de 360×640 ampliada 3× (1080×1920)
const K = 0.82; // tamanho do app dentro do celular (o celular ocupa ~85% da largura)
const PHONE_TOP = 150, PHONE_W = 360 * K + 16, PHONE_LEFT = (360 - PHONE_W) / 2;

// "Câmera": aproxima da barrinha, da meta em vidro e dos botões conforme a ação, e volta suave
type Cam = [number, number, number]; // ponto em foco (x, y) e zoom
const ANCHOR_Y = 390; // onde o ponto em foco fica na tela
const inY = (y: number) => PHONE_TOP + 8 + K * y; // posição de um ponto do app na tela
const camTarget = (f: number): Cam => {
  if (f >= 92 && f < 212) return [180, inY(390), 1.2]; // arrastando a barrinha
  if (f >= 212 && f < 278) return [180, inY(340), 1.3]; // meta enchendo
  if (f >= 278 && f < 322) return [180, inY(410), 1.2]; // tocando em "2 anos"
  if (f >= 322 && f < 448) return [180, inY(340), 1.3]; // carro enchendo até conquistar
  return [180, ANCHOR_Y, 1];
};
function camAt(frame: number, fps: number): Cam {
  let c: Cam = [180, ANCHOR_Y, 1];
  const a = 1 - Math.exp(-3.2 / fps);
  for (let f = 0; f <= frame; f++) {
    const t = camTarget(f);
    c = [c[0] + (t[0] - c[0]) * a, c[1] + (t[1] - c[1]) * a, c[2] + (t[2] - c[2]) * a];
  }
  return c;
}
const CAPTIONS = [
  { from: 0, text: "Arraste quanto guarda" },
  { from: 215, text: "Veja cada meta encher" },
  { from: 285, text: "Escolha o tempo" },
  { from: 360, text: "E conquiste todas" },
];

export const Reels = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof createGoalScene> | null>(null);
  const [handle] = useState(() => delayRender("fontes"));
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    Promise.all([inter.waitUntilDone(), serif.waitUntilDone()]).then(() => { setReady(true); continueRender(handle); });
  }, [handle]);

  const sim = simulate3D(frame, fps, totalAt);
  useLayoutEffect(() => {
    if (!canvas.current) return;
    if (!scene.current) scene.current = createGoalScene(canvas.current);
    scene.current.render(sim, (frame / fps) * 1000);
  });

  const g = GOALS3D[sim.cur];
  const months = monthsAt(frame);
  const thumbP = (monthlyRaw(frame) - 50) / 950;
  const conquered = sim.fill >= 1 && (sim.celebrate >= 0 || sim.swap >= 0 || sim.cur === 3);
  const others = GOALS3D.filter((x, i) => i !== sim.cur && sim.shown >= x.price).map((x) => x.short);
  const list = others.length > 1 ? others.slice(0, -1).join(", ") + " e " + others.at(-1) : others[0];
  const pct = Math.floor(sim.fill * 100);

  // Dedo (coordenadas dentro do app, antes de diminuir para caber no celular)
  const thumbX = 49 + 262 * thumbP, sliderY = 510, chip2X = 280, chipY = 561;
  const toChip = interpolate(frame, [278, 296], [0, 1], { ...clamp, easing: smooth });
  const dotX = interpolate(toChip, [0, 1], [thumbX, chip2X]);
  const dotY = interpolate(toChip, [0, 1], [sliderY, chipY]);
  const dotO = frame < 270 ? interpolate(frame, [86, 96, 210, 220], [0, 1, 1, 0], clamp) : interpolate(frame, [278, 290, 316, 326], [0, 1, 1, 0], clamp);
  const press = frame >= TAP && frame < TAP + 10 ? 1 - Math.sin(((frame - TAP) / 10) * Math.PI) * 0.18 : 1;
  const rip = interpolate(frame, [TAP, TAP + 18], [0, 1], clamp);

  const introOut = interpolate(frame, [62, 78], [0, 1], { ...clamp, easing: smooth });
  const outroIn = interpolate(frame, [462, 482], [0, 1], { ...clamp, easing: smooth });
  const pop = (start: number) => spring({ frame: frame - start, fps, config: { damping: 14, stiffness: 120 } });
  const phoneIn = spring({ frame: frame - 66, fps, config: { damping: 16, stiffness: 90 } });
  const cam = camAt(frame, fps);

  return (
    <AbsoluteFill style={{ background: BG, fontFamily: inter.fontFamily, color: FG }}>
      <Audio src={staticFile("trilha.wav")} volume={(f) => interpolate(f, [0, 10, REELS_FRAMES - 45, REELS_FRAMES], [0, 0.9, 0.9, 0], clamp)} />
      <div style={{ width: 360, height: 640, transform: `scale(${S})`, transformOrigin: "0 0", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: "-20% -30% auto", height: 560, opacity: 0.35, filter: "blur(10px)", background: `radial-gradient(closest-side, ${A}88, transparent) 10% 10% / 420px 420px no-repeat, radial-gradient(closest-side, ${B}77, transparent) 95% 45% / 380px 380px no-repeat` }} />

        {/* Câmera que aproxima e afasta o celular */}
        <div style={{ position: "absolute", inset: 0, transformOrigin: "0 0", transform: `translate(${180 - cam[0] * cam[2]}px, ${ANCHOR_Y - cam[1] * cam[2]}px) scale(${cam[2]})` }}>
        {/* Celular com o app */}
        <div style={{ position: "absolute", top: PHONE_TOP, left: PHONE_LEFT, width: PHONE_W, padding: 8, borderRadius: 40, background: "#0f172a", boxShadow: "0 40px 60px -30px rgb(15 23 42 / .55), 0 0 0 1.5px #334155 inset", transform: `translateY(${(1 - phoneIn) * 120}px)`, opacity: phoneIn }}>
          <div style={{ width: 360 * K, height: 612 * K, borderRadius: 32, overflow: "hidden", background: BG, position: "relative" }}>
            <div style={{ width: 360, height: 612, transform: `scale(${K})`, transformOrigin: "0 0", position: "absolute" }}>
              <div style={{ position: "absolute", top: 12, left: 24, right: 24, display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 700 }}><span>9:41</span><span style={{ width: 90, height: 26, borderRadius: 99, background: "#0f172a", position: "absolute", left: "50%", marginLeft: -45, top: -4 }} /><span>●●●</span></div>
              <div style={{ position: "absolute", top: 50, left: 0, right: 0, textAlign: "center", fontSize: 23, lineHeight: 1.05, letterSpacing: "-.04em", fontWeight: 800 }}>
                Quanto dá pra juntar<br /><span style={{ background: `linear-gradient(100deg, ${A}, ${B})`, WebkitBackgroundClip: "text", color: "transparent" }}>guardando todo mês?</span>
              </div>
              <div style={{ position: "absolute", top: 108, left: 0, right: 0, textAlign: "center" }}>
                <div style={{ fontSize: 13, color: MUTED, fontWeight: 600 }}>{months === 24 ? "Em 2 anos" : "Em 1 ano"}</div>
                <div style={{ fontSize: 38, fontWeight: 700, letterSpacing: "-.035em", fontVariantNumeric: "tabular-nums" }}>{brl(Math.round(sim.shown / 10) * 10)}</div>
              </div>
              <canvas ref={canvas} width={Math.round(360 * K * S * 1.35)} height={Math.round(220 * K * S * 1.35)} style={{ position: "absolute", top: 170, left: 0, width: 360, height: 220 }} />
              {/* Etiqueta da meta: barra de progresso por dentro */}
              <div style={{ position: "absolute", top: 392, left: "50%", transform: "translateX(-50%)", whiteSpace: "nowrap", overflow: "hidden", borderRadius: 20, padding: "8px 18px", textAlign: "center", border: conquered ? "1px solid transparent" : "1px solid rgb(15 23 42 / .08)", background: "#fff", color: conquered ? "#fff" : FG, boxShadow: "0 10px 24px -16px rgb(15 23 42 / .4)" }}>
                <div style={{ position: "absolute", inset: 0, width: `${conquered ? 100 : pct}%`, background: `linear-gradient(100deg, ${A}, ${B})`, opacity: conquered ? 1 : 0.16 }} />
                <div style={{ position: "relative", fontWeight: 800, fontSize: 15 }}>{conquered ? `${g.name} ✓ Conquistado!` : `${g.name} · ${pct}%`}</div>
                {list && <div style={{ position: "relative", fontSize: 12.5, fontWeight: 600, color: conquered ? "rgb(255 255 255 / .85)" : MUTED }}>{list} já {others.length > 1 ? "garantidos" : "garantido"} ✓</div>}
              </div>
              <div style={{ position: "absolute", top: 450, left: 18, width: 324, background: "#fff", border: "1px solid rgb(15 23 42 / .08)", borderRadius: 24, padding: "14px 16px", boxSizing: "border-box", boxShadow: "0 20px 40px -30px rgb(15 23 42 / .35)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 30 }}>
                  <span style={{ color: MUTED, fontWeight: 600, fontSize: 15 }}>Guardando por mês</span>
                  <b style={{ fontSize: 24, letterSpacing: "-.02em", fontVariantNumeric: "tabular-nums" }}>{brl(monthlyAt(frame))}</b>
                </div>
                <div style={{ position: "relative", height: 8, borderRadius: 9, margin: "12px 0 6px", background: "#e6e9f0" }}>
                  <div style={{ position: "absolute", inset: 0, width: `${thumbP * 100}%`, borderRadius: 9, background: `linear-gradient(90deg, ${A}, ${B})` }} />
                  <div style={{ position: "absolute", top: -11, left: `calc(${thumbP * 100}% - ${thumbP * 30}px)`, width: 30, height: 30, borderRadius: 99, background: "#fff", boxShadow: "0 0 0 1px rgb(15 23 42 / .1), 0 6px 14px -4px rgb(15 23 42 / .35)" }} />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: MUTED }}><span>R$ 50</span><span>R$ 1.000</span></div>
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  {[6, 12, 24].map((v) => (
                    <div key={v} style={{ flex: 1, textAlign: "center", padding: "9px 0", borderRadius: 14, fontWeight: 700, fontSize: 15, border: "1px solid rgb(15 23 42 / .08)", background: v === months ? FG : "#f3f5f9", color: v === months ? "#fff" : FG }}>
                      {v === 6 ? "6 meses" : v === 12 ? "1 ano" : "2 anos"}
                    </div>
                  ))}
                </div>
              </div>
              {/* Dedo e toque */}
              <div style={{ position: "absolute", left: chip2X - 24, top: chipY - 24, width: 48, height: 48, borderRadius: 99, border: `3px solid ${A}`, opacity: frame >= TAP ? 1 - rip : 0, transform: `scale(${1 + rip * 1.6})` }} />
              <div style={{ position: "absolute", left: dotX - 24, top: dotY - 24, width: 48, height: 48, borderRadius: 99, background: "rgb(15 23 42 / .22)", border: "3px solid rgb(255 255 255 / .9)", boxShadow: "0 6px 18px rgb(15 23 42 / .25)", opacity: dotO, transform: `scale(${press})` }} />
            </div>
          </div>
        </div>

        </div>

        {/* Legenda de cima, trocando conforme a cena (o celular passa por baixo dela) */}
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 150, background: `linear-gradient(${BG} 62%, ${BG}00)` }} />
        <div style={{ position: "absolute", top: 46, left: 0, right: 0, textAlign: "center" }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".18em", color: MUTED }}>SIMULADOR DE METAS</div>
          <div style={{ position: "relative", height: 44, marginTop: 6 }}>
            {CAPTIONS.map((c, i) => {
              const end = CAPTIONS[i + 1]?.from ?? 9999;
              const o = interpolate(frame, [c.from, c.from + 12, end - 6, end + 4], [0, 1, 1, 0], clamp);
              return (
                <div key={c.text} style={{ position: "absolute", inset: 0, fontFamily: serif.fontFamily, fontStyle: "italic", fontSize: 35, lineHeight: 1.1, opacity: o, transform: `translateY(${(1 - o) * 10}px)`, background: `linear-gradient(100deg, ${A}, ${B})`, WebkitBackgroundClip: "text", color: "transparent" }}>{c.text}</div>
              );
            })}
          </div>
        </div>

        <Cover style={{ transform: `translateY(${-introOut * 100}%)` }}>
          <Img src={staticFile("logo.svg")} style={{ width: 76, height: 76, borderRadius: 22, boxShadow: "0 20px 40px -10px rgb(0 0 0 / .4)", transform: `scale(${pop(4)})` }} />
          <div style={{ fontSize: 22, letterSpacing: "-.02em", opacity: pop(10) }}><b style={{ fontWeight: 800 }}>North</b>Finance</div>
          <div style={{ fontFamily: serif.fontFamily, fontStyle: "italic", fontSize: 58, lineHeight: 0.98 }}>
            {["Sua meta,", "enchendo."].map((line, i) => (
              <div key={line} style={{ opacity: pop(16 + i * 7), transform: `translateY(${(1 - pop(16 + i * 7)) * 30}px)` }}>{line}</div>
            ))}
          </div>
        </Cover>
        <Cover style={{ transform: `translateY(${(1 - outroIn) * 100}%)` }}>
          <Img src={staticFile("logo.svg")} style={{ width: 76, height: 76, borderRadius: 22, boxShadow: "0 20px 40px -10px rgb(0 0 0 / .4)", transform: `scale(${pop(474)})` }} />
          <div style={{ fontFamily: serif.fontFamily, fontStyle: "italic", fontSize: 58, lineHeight: 0.98 }}>
            {["Simule a", "sua meta"].map((line, i) => (
              <div key={line} style={{ opacity: pop(480 + i * 7), transform: `translateY(${(1 - pop(480 + i * 7)) * 30}px)` }}>{line}</div>
            ))}
          </div>
          <div style={{ fontSize: 22, letterSpacing: "-.02em", opacity: pop(496) }}><b style={{ fontWeight: 800 }}>North</b>Finance</div>
          <div style={{ fontSize: 15, fontWeight: 600, padding: "8px 16px", borderRadius: 99, background: "rgb(255 255 255 / .16)", border: "1px solid rgb(255 255 255 / .3)", opacity: pop(504) }}>Leva 10 segundos</div>
        </Cover>
      </div>
    </AbsoluteFill>
  );
};
