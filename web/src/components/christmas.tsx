"use client";
// Tema de Natal (1/12 a 6/01): capa verde no topo do Início, com bolinhas penduradas, neve caindo,
// presentes (o vermelho abre a tampa quando toca) e a mensagem da época.
// O topo (foto, saudação, olho) entra como children e fica dentro da capa.
// Tudo é desenhado sempre, mas só aparece com html[data-xmas] (CSS em globals.css). Quem liga é o
// script do <head>, antes de desenhar a tela: assim não "pisca". O botão do Menu desliga.
import Link from "next/link";
import { useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";

import type { ChristmasMessage } from "@/lib/christmas";

const OFF_KEY = "nf-natal";
const MSG_KEY = "nf-natal-msg";
const noop = () => () => {};

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Navegação privada pode bloquear o localStorage: vale só até fechar
  }
}

// Sorteio com semente fixa: servidor e navegador desenham a mesma neve
function seeded(seed: number) {
  return () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
}

const BALLS: [number, number, number, keyof typeof BALL_COLORS][] = [
  [18, 26, 7, "E"], [52, 44, 9, "R"], [96, 16, 6, "W"], [138, 36, 10, "G"], [186, 20, 7, "E"],
  [232, 48, 11, "R"], [276, 22, 8, "W"], [316, 40, 10, "G"], [356, 18, 7, "R"], [380, 34, 6, "E"],
];
const BALL_COLORS = {
  R: ["#ff8a80", "#d32f2f", "#6d0d0d"],
  G: ["#fff3c4", "#e2b54a", "#7a5612"],
  E: ["#9ff0c3", "#1f9d61", "#0a3f26"],
  W: ["#ffffff", "#dfe7f0", "#8ea2b8"],
};

const STAR = "M12 1.5l2.2 7.3 7.3 2.2-7.3 2.2L12 20.5l-2.2-7.3L2.5 11l7.3-2.2z";

export function ChristmasHero({ message, children }: { message: ChristmasMessage; children: ReactNode }) {
  const [opened, setOpened] = useState(0);
  const [hidden, setHidden] = useState(false);

  const rand = seeded(5);
  const colors = ["226,181,74", "255,255,255", "211,47,47", "159,240,195"];
  const bokeh = Array.from({ length: 12 }, (_, i) => {
    const size = 30 + rand() * 70;
    return { left: rand() * 100 - 10, top: rand() * 90, size, color: `rgba(${colors[i % 4]},${0.06 + rand() * 0.12})`, blur: 6 + rand() * 10 };
  });
  const snow = Array.from({ length: 40 }, (_, i) => {
    const size = 1.4 + rand() * 3.2;
    const duration = 6 + ((i * 37) % 50) / 10;
    return { left: rand() * 100, top: ((i * 29) % 100) * 0.9 - 10, size, opacity: 0.2 + rand() * 0.6, duration, delay: -(((i * 53) % 100) / 100) * duration };
  });

  function close() {
    save(MSG_KEY, message.key);
    document.documentElement.dataset.xmasMsg = message.key;
    setHidden(true);
  }

  return (
    <div className="xm-hero">
      <div className="xm-fx" aria-hidden="true">
        {bokeh.map((b, i) => (
          <span key={i} className="xm-bokeh" style={{ left: `${b.left}%`, top: `${b.top}%`, width: b.size, height: b.size, background: b.color, filter: `blur(${b.blur}px)` }} />
        ))}
        {snow.map((s, i) => (
          <span key={i} className="xm-snow" style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, opacity: s.opacity, animationDuration: `${s.duration}s`, animationDelay: `${s.delay}s` }} />
        ))}
        <svg className="xm-orn" viewBox="0 0 390 96" preserveAspectRatio="xMidYMin meet">
          {BALLS.map(([x, len, r, kind], i) => {
            const g = BALL_COLORS[kind];
            return (
              <g key={i}>
                <defs>
                  <radialGradient id={`xm-b${i}`} cx=".35" cy=".3" r=".85">
                    <stop offset="0" stopColor={g[0]} />
                    <stop offset=".45" stopColor={g[1]} />
                    <stop offset="1" stopColor={g[2]} />
                  </radialGradient>
                </defs>
                <line x1={x} y1="0" x2={x} y2={len} stroke="#e2b54a" strokeWidth="1" opacity=".6" />
                <rect x={x - r * 0.35} y={len - 2} width={r * 0.7} height={r * 0.45} rx="1" fill="#c9a14a" />
                <circle cx={x} cy={len + r} r={r} fill={`url(#xm-b${i})`} />
                <ellipse cx={x - r * 0.32} cy={len + r * 0.62} rx={r * 0.3} ry={r * 0.17} fill="#fff" opacity=".6" transform={`rotate(-30 ${x - r * 0.32} ${len + r * 0.62})`} />
              </g>
            );
          })}
        </svg>
        {/* Neve acumulada: a camada de trás fica atrás dos presentes */}
        <svg className="xm-drift xm-drift-back" viewBox="0 0 390 60" preserveAspectRatio="none">
          <path d="M0 26 C 35 10, 70 10, 105 24 S 175 40, 215 24 S 290 6, 330 20 S 375 30, 390 22 L390 60 L0 60Z" />
        </svg>
      </div>

      <div className="xm-content">
        {children}
        <svg className="xm-fx xm-star" viewBox="0 0 24 24" aria-hidden="true">
          <path d={STAR} fill="#f0cd6a" stroke="#0c4630" strokeWidth="1.5" />
        </svg>
        {!hidden && (
          <div className="xm-fx xm-msg">
            {/* Quem já fechou esta mensagem não vê de novo (o script do <head> marca html[data-xmas-msg]) */}
            <style>{`html[data-xmas-msg="${message.key}"] .xm-msg{display:none!important}`}</style>
            <button type="button" onClick={close} aria-label="Fechar mensagem" className="xm-x">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
            <p className="xm-chip">
              <svg width="13" height="13" viewBox="0 0 24 24"><path d={STAR} fill="currentColor" /></svg> {message.chip}
            </p>
            <p className="xm-text">{message.text}</p>
            {message.button && (
              <Link href={message.button.href} className="xm-btn">
                {message.button.label}
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Presentes: tocar abre a tampa do vermelho, solta brilhos dourados e ela fecha de novo */}
      <button type="button" className="xm-fx xm-gifts" aria-label="Abrir presente" onClick={() => setOpened((n) => n + 1)}>
        <svg viewBox="0 0 120 60" overflow="visible">
          <Gift x={26} y={30} w={26} h={18} body={["#f5f7fa", "#c9d3df"]} ribbon={["#1f9d61", "#0b4a2c"]} id="xm-g3" />
          <Gift x={84} y={28} w={26} h={20} body={["#f3d27a", "#b88a2a"]} ribbon={["#d32f2f", "#7f1010"]} id="xm-g2" />
          <Gift x={52} y={14} w={34} h={34} body={["#e04646", "#8e1616"]} ribbon={["#f3d27a", "#b88a2a"]} id="xm-g1" lidKey={opened} />
        </svg>
        <svg className="xm-glint" viewBox="0 0 24 24"><path d={STAR} fill="#fff3c4" /></svg>
        {opened > 0 && (
          <span key={opened} className="xm-burst">
            {Array.from({ length: 12 }, (_, i) => {
              const angle = (i / 12) * Math.PI * 2;
              const dist = 34 + (i % 3) * 10;
              return <i key={i} style={{ "--dx": `${Math.cos(angle) * dist}px`, "--dy": `${Math.sin(angle) * dist - 10}px` } as CSSProperties} />;
            })}
          </span>
        )}
      </button>

      <svg className="xm-fx xm-drift xm-drift-front" viewBox="0 0 390 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 40 C 30 26, 65 24, 100 36 S 165 52, 205 38 S 280 20, 320 34 S 370 44, 390 36 L390 60 L0 60Z" />
      </svg>
    </div>
  );
}

function Gift({ x, y, w, h, body, ribbon, id, lidKey }: { x: number; y: number; w: number; h: number; body: [string, string]; ribbon: [string, string]; id: string; lidKey?: number }) {
  const lid = (
    <>
      <rect x="-2" y={h * 0.14} width={w + 4} height={h * 0.2} rx="2" fill={`url(#${id})`} style={{ filter: "brightness(1.12)" }} />
      <path d={`M${w / 2} ${h * 0.15} C ${w * 0.2} ${-h * 0.18}, ${w * 0.02} ${h * 0.14}, ${w / 2} ${h * 0.15} Z`} fill={ribbon[0]} stroke={ribbon[1]} strokeWidth=".8" />
      <path d={`M${w / 2} ${h * 0.15} C ${w * 0.8} ${-h * 0.18}, ${w * 0.98} ${h * 0.14}, ${w / 2} ${h * 0.15} Z`} fill={ribbon[0]} stroke={ribbon[1]} strokeWidth=".8" />
      <circle cx={w / 2} cy={h * 0.15} r={w * 0.07} fill={ribbon[1]} />
    </>
  );
  return (
    <g transform={`translate(${x} ${y})`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={body[0]} /><stop offset="1" stopColor={body[1]} /></linearGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={ribbon[1]} /><stop offset=".5" stopColor={ribbon[0]} /><stop offset="1" stopColor={ribbon[1]} /></linearGradient>
      </defs>
      <ellipse cx={w / 2} cy={h + 2} rx={w * 0.6} ry="3" fill="#000" opacity=".18" />
      <rect x="0" y={h * 0.22} width={w} height={h * 0.78} rx="2.5" fill={`url(#${id})`} />
      <rect x={w / 2 - w * 0.09} y={h * 0.22} width={w * 0.18} height={h * 0.78} fill={`url(#${id}r)`} />
      <rect x="2" y={h * 0.36} width={w * 0.16} height={h * 0.5} rx="1.5" fill="#fff" opacity=".14" />
      {lidKey === undefined ? lid : (
        <g key={lidKey} className={lidKey > 0 ? "xm-lid" : undefined}>
          {lid}
          <rect x={w / 2 - w * 0.09} y={h * 0.14} width={w * 0.18} height={h * 0.2} fill={`url(#${id}r)`} />
        </g>
      )}
    </g>
  );
}

/** Menu: liga e desliga o tema de Natal neste aparelho. */
export function ChristmasToggle() {
  // Lê do <html> (quem decide é o script do <head>); no servidor, mostra ligado
  const [changed, setChanged] = useState<boolean | null>(null);
  const initial = useSyncExternalStore(noop, () => document.documentElement.dataset.xmas === "1", () => true);
  const on = changed ?? initial;

  function toggle() {
    const next = !on;
    setChanged(next);
    save(OFF_KEY, next ? "on" : "off");
    if (next) document.documentElement.dataset.xmas = "1";
    else delete document.documentElement.dataset.xmas;
  }

  return (
    <button type="button" role="switch" aria-checked={on} onClick={toggle} className="flex w-full items-center justify-between gap-4 text-left">
      <span className="text-sm text-muted">Enfeites de fim de ano na tela inicial, até 6 de janeiro.</span>
      <span className={`relative h-7 w-12 flex-none rounded-full transition-colors ${on ? "bg-[#1f8a5b]" : "bg-line"}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`} />
      </span>
    </button>
  );
}
