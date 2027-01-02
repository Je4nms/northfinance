"use client";
// Página de apresentação (/bem-vindo), para quem ainda não entrou: uma bússola 3D do NorthFinance
// e uma história em 5 capítulos. Conforme a pessoa rola, a agulha muda de direção e, no fim, aponta para o norte.
// Abre com um contador de carregamento rápido e tem um granulado sutil no fundo.
// O 3D (three.js) só é baixado aqui, depois que a página aparece.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { SiteThemeToggle, useSiteDark } from "@/components/site-theme";

type Compass = { setProgress: (p: number) => void; setDark: (dark: boolean) => void; dispose: () => void };

const CHAPTERS = 5;
const BARS = [["100%", "#3b82f6", "+12%"], ["66%", "#eab308", "+40%"], ["60%", "#10b981", "igual"], ["47%", "#8b5cf6", "-14%"], ["28%", "#06b6d4", "-25%"]];


// Ano na etiqueta do topo ("2027 · Um novo norte"). Fica fixo no momento do build, que acontece a cada deploy.
const YEAR = new Date().getFullYear();
export function Landing() {
  const stage = useRef<HTMLDivElement>(null);
  const compass = useRef<Compass | null>(null);
  const [progress, setProgress] = useState(0);
  const dark = useSiteDark();
  const darkRef = useRef(dark);

  useEffect(() => {
    let cancelled = false;
    const read = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      return max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    };
    import("@/lib/landing-compass").then(({ createCompass }) => {
      if (cancelled || !stage.current) return;
      compass.current = createCompass(stage.current);
      compass.current.setProgress(read());
      compass.current.setDark(darkRef.current);
    });
    function onScroll() {
      const p = read();
      setProgress(p);
      compass.current?.setProgress(p);
    }
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelled = true;
      removeEventListener("scroll", onScroll);
      compass.current?.dispose();
      compass.current = null;
    };
  }, []);

  // A bússola acompanha o tema escolhido no botão do topo
  useEffect(() => {
    darkRef.current = dark;
    compass.current?.setDark(dark);
  }, [dark]);

  const chapter = Math.round(progress * (CHAPTERS - 1)) + 1;

  return (
    <div className="nl">
      <div className="nl-grain" aria-hidden="true" />
      <Preloader />
      <nav className="nl-nav">
        <Link href="/bem-vindo" className="nl-brand"><img src="/logo.svg" alt="" /><span><b>North</b>Finance</span></Link>
        <Link href="/simulador" className="nl-mono nl-hide-sm">Simulador</Link>
        <SiteThemeToggle className="nl-theme" />
        <Link href="/entrar" className="nl-nav-cta">Entrar</Link>
      </nav>

      <div className="nl-stage" ref={stage} aria-hidden="true" />
      <div className="nl-progress" aria-hidden="true"><i style={{ width: `${progress * 100}%` }} /></div>
      <div className="nl-counter nl-mono" aria-hidden="true">{String(chapter).padStart(2, "0")} / {String(CHAPTERS).padStart(2, "0")}</div>

      <main>
        <section className="nl-ch">
          <p className="nl-kick"><i /><span className="nl-mono">{YEAR} · Um novo norte</span></p>
          <h1>Seu dinheiro tem direção<i className="nl-dot">.</i><span>Agora você também.</span></h1>
          <p className="nl-lead">O NorthFinance mostra para onde vai cada real, quanto falta para as suas metas e o que dá para guardar. Simples como anotar no celular.</p>
          <div className="nl-row">
            <Link href="/entrar" className="nl-btn">Começar agora</Link>
            <span className="nl-mono">Role para explorar ↓</span>
          </div>
        </section>

        <section className="nl-ch">
          <p className="nl-kick"><i /><span className="nl-mono">02 · Anote</span></p>
          <h2>Três toques.<br /><span>Ou só fale.</span></h2>
          <p className="nl-lead">“Gastei 45 no mercado.” Pronto: valor, categoria e data no lugar certo.</p>
          <div className="nl-card">
            <p className="nl-step"><b>R$ 45,90</b> Mercado do bairro</p>
            <p className="nl-step"><b>Mercado</b> · hoje</p>
          </div>
        </section>

        <section className="nl-ch">
          <p className="nl-kick"><i /><span className="nl-mono">03 · Entenda</span></p>
          <h2>Veja para onde<br /><span>o mês está indo.</span></h2>
          <p className="nl-lead">Cada categoria comparada com o mês passado, no mesmo período. Você sabe onde apertar antes do fim do mês.</p>
          <div className="nl-card">
            <div className="nl-bars">
              {BARS.map(([h, c, l]) => (
                <div key={c}><i style={{ height: h, background: c }} /><span>{l}</span></div>
              ))}
            </div>
          </div>
        </section>

        <section className="nl-ch">
          <p className="nl-kick"><i /><span className="nl-mono">04 · Planeje e conquiste</span></p>
          <h2>Metas que enchem<br /><span>na sua frente.</span></h2>
          <p className="nl-lead">Escolha quanto guardar por mês e acompanhe cada meta subindo, do celular novo à entrada do carro.</p>
          <div className="nl-card nl-goal">
            <div className="nl-glass"><i /></div>
            <div>
              <p className="nl-mono">Viagem de férias</p>
              <p className="nl-pct">80%</p>
              <span className="nl-pill">✓ Celular já garantido</span>
            </div>
          </div>
          <Link href="/simulador" className="nl-mono nl-link">Simular uma meta →</Link>
        </section>

        <section className="nl-ch">
          <p className="nl-kick"><i /><span className="nl-mono">05 · Comece</span></p>
          <h2>O próximo passo<br /><span>aponta para cá.</span></h2>
          <p className="nl-lead">Gratuito e por convite: entre com a sua conta Google e peça o seu convite a quem já usa.</p>
          <div className="nl-row">
            <Link href="/entrar" className="nl-btn">Entrar no NorthFinance</Link>
          </div>
          <footer className="nl-mono nl-footer">NorthFinance · gratuito · feito no Brasil · <Link href="/termos">Termos</Link> · <Link href="/privacidade">Privacidade</Link></footer>
        </section>
      </main>
    </div>
  );
}

/** Entrada: contador de 0 a 100% enquanto a página arruma a casa, e some sozinho. */
function Preloader() {
  const [pct, setPct] = useState(0);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = requestAnimationFrame(() => setGone(true));
      return () => cancelAnimationFrame(id);
    }
    const start = performance.now();
    let id = 0;
    const tick = (now: number) => {
      const u = Math.min(1, (now - start) / 900);
      setPct(Math.round((1 - Math.pow(1 - u, 3)) * 100));
      if (u < 1) id = requestAnimationFrame(tick);
      else setTimeout(() => setGone(true), 450);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  if (gone) return null;
  return (
    <div className={`nl-pre${pct >= 100 ? " out" : ""}`} aria-hidden="true">
      <span className="nl-mono">Carregando o seu norte</span>
      <b>{pct}%</b>
    </div>
  );
}
