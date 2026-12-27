"use client";
// Simulador de metas (/simulador): a pessoa escolhe quanto guarda por mês e por quanto tempo;
// a meta em vidro (3D) enche de líquido e a lista mostra o que dá para comprar com o total.
// O 3D (three.js) só é baixado aqui, depois que a página aparece.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { SiteThemeToggle } from "@/components/site-theme";

const COLORS = ["#1e4fd6", "#22c55e"] as const;
const MONTHS = [
  { value: 6, label: "6 meses", title: "Em 6 meses" },
  { value: 12, label: "1 ano", title: "Em 1 ano" },
  { value: 24, label: "2 anos", title: "Em 2 anos" },
];
const GOALS = [
  { name: "Celular novo", short: "Celular", price: 1500, icon: <><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></> },
  { name: "Viagem de férias", short: "Viagem", price: 3000, icon: <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" /> },
  { name: "Reserva de emergência", short: "Reserva", price: 6000, icon: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /> },
  { name: "Entrada do carro", short: "Carro", price: 12000, icon: <><path d="M5 17h14M6 17l1.5-6h9L18 17M7 17v2M17 17v2" /><circle cx="8" cy="14" r=".5" /><circle cx="16" cy="14" r=".5" /></> },
];
const brl = (v: number) => "R$ " + v.toLocaleString("pt-BR");

type Goal3D = { update: (total: number) => void; dispose: () => void };

export function Simulator() {
  const [monthly, setMonthly] = useState(200);
  const [months, setMonths] = useState(12);
  const stage = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const goal3d = useRef<Goal3D | null>(null);
  const total = monthly * months;
  const latest = useRef(total);
  // Valor que aparece no número grande: sobe contando junto com o líquido (vem do 3D)
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    import("@/lib/simulator-goal").then(({ createGoal }) => {
      if (cancelled || !stage.current || !pill.current) return;
      goal3d.current = createGoal(stage.current, pill.current, COLORS, GOALS.map(({ name, short, price }) => ({ name, short, price })), setShown);
      goal3d.current.update(latest.current);
    });
    return () => {
      cancelled = true;
      goal3d.current?.dispose();
      goal3d.current = null;
    };
  }, []);

  useEffect(() => {
    latest.current = total;
    goal3d.current?.update(total);
  }, [total]);

  return (
    <div className="lp" style={{ "--a": COLORS[0], "--b": COLORS[1] } as React.CSSProperties}>
      <div className="lp-glow" />
      <nav className="lp-nav">
        <Link className="lp-brand" href="/bem-vindo"><img src="/logo.svg" alt="" /><span><b>North</b>Finance</span></Link>
        <span className="lp-nav-end">
          <SiteThemeToggle className="lp-theme" />
          <Link className="lp-nav-cta" href="/entrar">Entrar</Link>
        </span>
      </nav>

      <main className="sim-main">
        <span className="lp-kicker"><i /> Simulador de metas</span>
        <h1>Quanto dá pra juntar<br /><span className="lp-grad">guardando todo mês?</span></h1>

        <div className="sim-total">
          <small>{MONTHS.find((m) => m.value === months)?.title}</small>
          <b aria-hidden="true">{brl(shown ?? total)}</b>
          <span className="sim-sr" aria-live="polite">{brl(total)}</span>
        </div>
        <div className="sim-stage" ref={stage} aria-hidden="true" />
        <span className="sim-pill" ref={pill} aria-hidden="true" />

        <div className="sim-panel">
          <div className="sim-row"><span>Guardando por mês</span><b>{brl(monthly)}</b></div>
          <input
            className="sim-range"
            type="range"
            min={50}
            max={1000}
            step={50}
            value={monthly}
            aria-label="Quanto guardar por mês"
            onChange={(e) => setMonthly(Number(e.target.value))}
            style={{ "--p": `${((monthly - 50) / 950) * 100}%` } as React.CSSProperties}
          />
          <div className="sim-ticks"><span>R$ 50</span><span>R$ 1.000</span></div>
          <div className="sim-chips" role="group" aria-label="Por quanto tempo">
            {MONTHS.map((m) => (
              <button key={m.value} type="button" className="sim-chip" aria-pressed={months === m.value} onClick={() => setMonths(m.value)}>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <h2>Com isso dá para…</h2>
        <div className="sim-goals">
          {GOALS.map((g) => {
            const share = Math.min(1, total / g.price);
            return (
              <div key={g.name} className={`sim-g${share >= 1 ? " done" : ""}`}>
                <div className="ic"><svg viewBox="0 0 24 24">{g.icon}</svg></div>
                <div>
                  <b>{g.name}</b>
                  <small>{brl(g.price)}</small>
                  <div className="sim-bar"><i style={{ width: `${share * 100}%` }} /></div>
                </div>
                <span className="sim-ok" aria-label={share >= 1 ? "Dá para juntar" : undefined}>✓</span>
              </div>
            );
          })}
        </div>

        <Link className="lp-btn lp-btn-main sim-cta" href="/entrar?depois=metas">Criar essa meta no NorthFinance →</Link>
        <p className="sim-note">Simulação sem juros, só guardando todo mês. Os valores das metas são exemplos.</p>
      </main>
    </div>
  );
}
