// Compõe a trilha dos vídeos por código (lo-fi animado, 100 BPM) e salva em public/trilha.wav.
// É uma música original, sem direitos de terceiros. Rodar: node scripts/trilha.mjs
import { writeFileSync, mkdirSync } from "node:fs";

const SR = 44100, BPM = 100, BEAT = 60 / BPM, BAR = BEAT * 4;
const SECONDS = Number(process.argv[2] || 20);
const N = Math.floor(SR * SECONDS);
const L = new Float32Array(N), R = new Float32Array(N);
const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Acordes (Fmaj7, Em7, Dm7, Cmaj7): quentes e descendo, clima de "dá pra conseguir"
const CHORDS = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]];

function add(buf, start, len, fn, gain = 1) {
  const s0 = Math.max(0, Math.floor(start * SR)), s1 = Math.min(N, Math.floor((start + len) * SR));
  for (let i = s0; i < s1; i++) buf[i] += fn((i - s0) / SR) * gain;
}
const both = (start, len, fn, gl, gr = gl) => { add(L, start, len, fn, gl); add(R, start, len, fn, gr); };

const bars = Math.ceil(SECONDS / BAR);
for (let b = 0; b < bars; b++) {
  const t0 = b * BAR, chord = CHORDS[b % 4];
  // Pad: notas longas e macias, um pouco desafinadas entre esquerda e direita (fica largo)
  chord.forEach((m) => {
    const f = freq(m);
    const env = (t) => Math.min(1, t / 0.35) * Math.min(1, (BAR + 0.3 - t) / 0.5);
    add(L, t0, BAR + 0.3, (t) => env(t) * (Math.sin(2 * Math.PI * f * 0.998 * t) + 0.25 * Math.sin(4 * Math.PI * f * t)), 0.035);
    add(R, t0, BAR + 0.3, (t) => env(t) * (Math.sin(2 * Math.PI * f * 1.002 * t) + 0.25 * Math.sin(4 * Math.PI * f * t)), 0.035);
  });
  // Piano elétrico: arpejo em colcheias
  const arp = [0, 1, 2, 3, 2, 1, 3, 2];
  arp.forEach((k, j) => {
    const f = freq(chord[k] + 12), st = t0 + j * BEAT / 2;
    const pan = 0.5 + Math.sin(j) * 0.25;
    both(st, 1.2, (t) => Math.exp(-t * 4.5) * (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2 * t) * Math.exp(-t * 9)) * (1 + 0.15 * Math.sin(2 * Math.PI * 5 * t)), 0.07 * (1 - pan) * 2 * 0.7, 0.07 * pan * 2 * 0.7);
  });
  if (b === 0) continue; // primeiro compasso: só a harmonia (entrada suave)
  // Baixo
  const root = freq(chord[0] - 12);
  [[0, BEAT * 1.6], [BEAT * 2, BEAT * 1.2], [BEAT * 3.5, BEAT * 0.45]].forEach(([o, len]) => {
    both(t0 + o, len + 0.1, (t) => Math.min(1, t / 0.01) * Math.min(1, (len + 0.1 - t) / 0.08) * (Math.sin(2 * Math.PI * root * t) + 0.35 * Math.sin(4 * Math.PI * root * t)), 0.16);
  });
  // Bumbo nos tempos 1 e 3
  [0, 2].forEach((beat) => {
    both(t0 + beat * BEAT, 0.35, (t) => { const f = 45 + 85 * Math.exp(-t * 28); return Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 9); }, 0.42);
  });
  // Palma nos tempos 2 e 4 (ruído filtrado)
  [1, 3].forEach((beat) => {
    let lp = 0;
    both(t0 + beat * BEAT, 0.25, (t) => { const n = rnd() * 2 - 1; lp += 0.35 * (n - lp); return (n - lp) * Math.exp(-t * 16); }, 0.16);
  });
  // Chimbal em colcheias
  for (let j = 0; j < 8; j++) {
    let lp = 0; const pan = j % 2 ? 0.65 : 0.35, vel = j % 2 ? 0.6 : 1;
    both(t0 + j * BEAT / 2 + (j % 2 ? 0.012 : 0), 0.08, (t) => { const n = rnd() * 2 - 1; lp += 0.6 * (n - lp); return (n - lp) * Math.exp(-t * 60); }, 0.07 * vel * (1 - pan) * 2, 0.07 * vel * pan * 2);
  }
}
// Chiado de vinil, bem baixinho
for (let i = 0; i < N; i++) if (rnd() < 0.00025) { const a = (rnd() * 0.5 + 0.2) * 0.05; for (let k = 0; k < 40 && i + k < N; k++) { const v = a * Math.exp(-k / 6) * (rnd() * 2 - 1); L[i + k] += v; R[i + k] += v; } }

// Entrada e saída suaves, limitador e normalização
let peak = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR, fade = Math.min(1, t / 0.6) * Math.min(1, (SECONDS - t) / 1.6);
  L[i] = Math.tanh(L[i] * fade * 1.2); R[i] = Math.tanh(R[i] * fade * 1.2);
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const norm = 0.89 / peak;
const out = Buffer.alloc(44 + N * 4);
out.write("RIFF", 0); out.writeUInt32LE(36 + N * 4, 4); out.write("WAVE", 8); out.write("fmt ", 12);
out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(SR, 24);
out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { out.writeInt16LE(Math.round(L[i] * norm * 32767), 44 + i * 4); out.writeInt16LE(Math.round(R[i] * norm * 32767), 46 + i * 4); }
mkdirSync("public", { recursive: true });
writeFileSync("public/trilha.wav", out);
console.log(`trilha.wav: ${SECONDS}s, ${BPM} BPM`);
