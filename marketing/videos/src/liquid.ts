// "Letras com líquido": o nome da meta gigante, em serifa, enchendo por dentro.
// Tudo é calculado a partir do número do quadro, então o vídeo sai igual toda vez.

export const A = "#1e4fd6";
export const B = "#22c55e";
export const GOALS = [
  { w: "Celular", n: "Celular novo", p: 1500 },
  { w: "Viagem", n: "Viagem de férias", p: 3000 },
  { w: "Reserva", n: "Reserva de emergência", p: 6000 },
  { w: "Carro", n: "Entrada do carro", p: 12000 },
];
const TOP = GOALS.length - 1;
const goalFor = (v: number) => {
  const i = GOALS.findIndex((g) => v < g.p);
  return i < 0 ? TOP : i;
};

export type Sim = {
  shown: number; cur: number; celebrate: number; swap: number; swapTo: number; switched: boolean;
  doneLast: boolean; slosh: number; prevFill: number; calm: number; fill: number;
  shimmer: number; phase: "out" | "in" | null; pu: number;
};

// Avança a simulação até o quadro pedido. total(f) diz quanto está guardado em cada quadro.
export function simulate(frame: number, fps: number, total: (f: number) => number): Sim {
  const dt = 1 / fps;
  const s: Sim = { shown: total(0), cur: goalFor(total(0)), celebrate: -1, swap: -1, swapTo: 0, switched: false, doneLast: total(0) >= GOALS[TOP].p, slosh: 0, prevFill: 0, calm: 0, fill: 0, shimmer: -1, phase: null, pu: 0 };
  s.prevFill = s.fill = Math.min(1, s.shown / GOALS[s.cur].p);
  for (let f = 1; f <= frame; f++) {
    const tot = total(f);
    if (s.swap < 0 && s.celebrate < 0) {
      const price = GOALS[s.cur].p;
      if (tot >= s.shown) {
        const stopHere = tot >= price && !(s.cur === TOP && s.doneLast);
        const stop = stopHere ? price : tot;
        s.shown = Math.min(stop, s.shown + Math.max((stop - s.shown) * (1 - Math.exp(-dt * 3)), 1400 * dt));
        if (stopHere && s.shown >= price) { s.shown = price; s.celebrate = 0; }
        if (s.cur === TOP && s.doneLast && tot >= price) s.shown = tot;
      } else {
        s.doneLast = false;
        s.shown = Math.max(tot, s.shown - Math.max((s.shown - tot) * (1 - Math.exp(-dt * 6)), 2500 * dt));
        const target = goalFor(tot);
        if (target < s.cur && s.shown - tot < 1) { s.swap = 0; s.swapTo = target; }
      }
    }
    if (tot < GOALS[TOP].p) s.doneLast = false;
    s.shimmer = -1;
    if (s.celebrate >= 0) {
      s.celebrate += dt;
      s.shimmer = Math.min(1, s.celebrate / 0.9);
      if (s.celebrate > 1.05) { s.celebrate = -1; if (s.cur < TOP) { s.swap = 0; s.swapTo = s.cur + 1; } else s.doneLast = true; }
    }
    s.phase = null;
    if (s.swap >= 0) {
      s.swap += dt;
      if (s.swap < 0.45) { s.phase = "out"; s.pu = s.swap / 0.45; }
      else { if (!s.switched) { s.cur = s.swapTo; s.switched = true; } s.phase = "in"; s.pu = (s.swap - 0.45) / 0.6; }
      if (s.swap > 1.05) { s.swap = -1; s.switched = false; s.phase = null; }
    }
    s.fill = Math.min(1, s.shown / GOALS[s.cur].p);
    s.slosh += Math.abs(s.fill - s.prevFill) * 5; s.slosh *= Math.exp(-dt * 1.4); s.prevFill = s.fill;
    s.calm += ((s.celebrate >= 0 || s.fill >= 1 ? 1 : 0) - s.calm) * (1 - Math.exp(-dt * 3));
  }
  return s;
}

const ease = (u: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);
const SERIF = '"Instrument Serif", Georgia, serif';

let seed = 3;
const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
const bubbles = Array.from({ length: 30 }, () => ({ x: rnd(), s: 0.25 + rnd() * 0.6, r: 1 + rnd() * 2.6, ph: rnd() }));

// Desenha o quadro: letras de vidro, líquido com onda e bolhas, brilho e reflexo no chão
export function drawLiquid(cv: HTMLCanvasElement, s: Sim, t: number, bg: string) {
  const W = cv.width, H = cv.height, k = W / 720;
  const ctx = cv.getContext("2d")!;
  const mask = document.createElement("canvas"); mask.width = W; mask.height = H;
  const liq = document.createElement("canvas"); liq.width = W; liq.height = H;
  const mctx = mask.getContext("2d")!, lctx = liq.getContext("2d")!;

  const word = GOALS[s.cur].w;
  ctx.font = `italic 400 100px ${SERIF}`;
  const widths = [...word].map((ch) => ctx.measureText(ch).width);
  const tw = ctx.measureText(word).width;
  const fs = Math.min((W * 0.88) / tw * 100, H * 0.8);
  let x = (W - tw * fs / 100) / 2;
  const letters = [...word].map((ch, i) => { const l = { ch, x }; x += widths[i] * fs / 100; return l; });
  const base = H * 0.38 + fs * 0.36;
  const top = base - fs * 0.7, bottom = base + fs * 0.04, left = (W - tw * fs / 100) / 2, right = W - left;
  const anim = (i: number) => {
    if (!s.phase) return { dy: 0, a: 1, blur: 0 };
    const e = ease((s.pu - i * 0.06) / 0.5);
    return s.phase === "out" ? { dy: -e * 26 * k, a: 1 - e, blur: e * 6 } : { dy: (1 - e) * 40 * k, a: e, blur: (1 - e) * 6 };
  };
  const drawWord = (c: CanvasRenderingContext2D, style: (c: CanvasRenderingContext2D, ch: string, x: number, y: number) => void) => {
    c.font = `italic 400 ${fs}px ${SERIF}`;
    letters.forEach((l, i) => {
      const an = anim(i);
      c.globalAlpha = an.a;
      c.filter = an.blur > 0.3 ? `blur(${an.blur * k}px)` : "none";
      style(c, l.ch, l.x, base + an.dy);
    });
    c.globalAlpha = 1; c.filter = "none";
  };

  ctx.clearRect(0, 0, W, H);
  drawWord(mctx, (c, ch, x, y) => { c.fillStyle = "#fff"; c.fillText(ch, x, y); });

  const level = bottom - (bottom - top) * Math.min(1.04, s.fill * 1.04);
  const amp = (2.5 + Math.min(14, s.slosh * 40)) * k * (1 - s.calm * 0.8);
  const wave = (x: number, sp: number) => level + Math.sin(x / W * 9 + t * 0.0021 * sp) * amp + Math.sin(x / W * 23 - t * 0.0032) * amp * 0.45;
  const path = (sp: number, dy: number) => { lctx.beginPath(); lctx.moveTo(0, H); for (let x = 0; x <= W; x += 6) lctx.lineTo(x, wave(x, sp) + dy); lctx.lineTo(W, H); lctx.closePath(); };
  path(-1.3, -4 * k); lctx.fillStyle = "rgba(34,197,94,.22)"; lctx.fill();
  const g = lctx.createLinearGradient(left, 0, right, 0); g.addColorStop(0, A); g.addColorStop(1, B);
  path(1, 0); lctx.fillStyle = g; lctx.fill();
  const shade = lctx.createLinearGradient(0, level, 0, bottom); shade.addColorStop(0, "rgba(255,255,255,.18)"); shade.addColorStop(1, "rgba(0,0,30,.22)");
  lctx.fillStyle = shade; lctx.fill();
  lctx.beginPath(); for (let x = 0; x <= W; x += 6) { if (x) lctx.lineTo(x, wave(x, 1) + 1.5 * k); else lctx.moveTo(x, wave(x, 1) + 1.5 * k); }
  lctx.strokeStyle = "rgba(255,255,255,.75)"; lctx.lineWidth = 2 * k; lctx.stroke();
  bubbles.forEach((b) => {
    const span = bottom - level; if (span < 8 * k) return;
    const u = (t * 0.00025 * b.s + b.ph) % 1;
    const y = bottom - u * span, bx = left + b.x * (right - left) + Math.sin(t * 0.003 + b.ph * 9) * 3 * k;
    lctx.beginPath(); lctx.arc(bx, y, b.r * k, 0, Math.PI * 2); lctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - u)})`; lctx.fill();
  });
  if (s.shimmer >= 0) {
    const sx = left - 200 * k + (right - left + 400 * k) * ease(s.shimmer);
    const sg = lctx.createLinearGradient(sx - 90 * k, 0, sx + 90 * k, 0);
    sg.addColorStop(0, "rgba(255,255,255,0)"); sg.addColorStop(0.5, `rgba(255,255,255,${0.75 * Math.sin(s.shimmer * Math.PI)})`); sg.addColorStop(1, "rgba(255,255,255,0)");
    lctx.save(); lctx.transform(1, 0, -0.35, 1, 0, 0); lctx.fillStyle = sg; lctx.fillRect(0, 0, W * 2, H); lctx.restore();
  }
  lctx.globalCompositeOperation = "destination-in";
  lctx.drawImage(mask, 0, 0);

  ctx.save(); ctx.translate(0, base * 2 + 6 * k); ctx.scale(1, -1); ctx.globalAlpha = 0.12; ctx.drawImage(liq, 0, 0); ctx.restore();
  const fade = ctx.createLinearGradient(0, base, 0, H); fade.addColorStop(0, bg + "00"); fade.addColorStop(0.6, bg);
  ctx.fillStyle = fade; ctx.fillRect(0, base + 2 * k, W, H);

  drawWord(ctx, (c, ch, x, y) => {
    c.fillStyle = "rgba(15,23,42,.045)"; c.fillText(ch, x, y);
    c.lineWidth = 1.1 * k; c.strokeStyle = "rgba(15,23,42,.22)"; c.strokeText(ch, x, y);
  });
  ctx.drawImage(liq, 0, 0);
  drawWord(ctx, (c, ch, x, y) => { c.lineWidth = 0.9 * k; c.strokeStyle = "rgba(255,255,255,.55)"; c.strokeText(ch, x - 0.8 * k, y - 0.8 * k); });
}
