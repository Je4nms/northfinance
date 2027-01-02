"use client";
// Página de apresentação (/bem-vindo), para quem ainda não entrou: uma bússola 3D do NorthFinance
// e uma história em 5 capítulos. Conforme a pessoa rola, a agulha muda de direção e, no fim, aponta para o norte.
// Cada capítulo entra com os títulos subindo de trás de uma "cortina", e o botão de entrar leva à próxima
// tela com uma faixa que sobe (sem animação para quem pediu "reduzir movimento"). Granulado sutil no fundo.
// O 3D (three.js) só é baixado aqui, depois que a página aparece.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type MouseEvent, type ReactNode, useEffect, useRef } from "react";

import { SiteThemeToggle, useSiteDark } from "@/components/site-theme";

type Compass = { setProgress: (p: number) => void; setDark: (dark: boolean) => void; dispose: () => void };

const CHAPTERS = 5;
const BARS = [["100%", "#3b82f6", "+12%"], ["66%", "#eab308", "+40%"], ["60%", "#10b981", "igual"], ["47%", "#8b5cf6", "-14%"], ["28%", "#06b6d4", "-25%"]];


// Ano na etiqueta do topo ("2027 · Um novo norte"). Fica fixo no momento do build, que acontece a cada deploy.
const YEAR = new Date().getFullYear();
export function Landing() {
  const stage = useRef<HTMLDivElement>(null);
  const compass = useRef<Compass | null>(null);
  const bar = useRef<HTMLElement>(null);
  const counter = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const dark = useSiteDark();
  const wipeTo = useWipe();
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
    // A barra e o contador mudam direto na página, sem redesenhar tudo a cada movimento do dedo
    function onScroll() {
      const p = read();
      compass.current?.setProgress(p);
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      const ch = Math.round(p * (CHAPTERS - 1)) + 1;
      const num = counter.current?.firstElementChild;
      if (num) num.textContent = String(ch).padStart(2, "0");
      // No celular a história fica parada na tela e troca de capítulo conforme a rolagem:
      // o capítulo da vez ganha "on" (entra com a cortina) e os outros saem
      if (root.current && root.current.dataset.ch !== String(ch)) {
        root.current.dataset.ch = String(ch);
        main.current?.querySelectorAll(".nl-ch").forEach((el, i) => el.classList.toggle("on", i === ch - 1));
      }
    }
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    // Cada capítulo ganha a classe "in" quando aparece na tela: é ela que solta a cortina dos títulos
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    }), { threshold: 0.2 });
    main.current?.querySelectorAll(".nl-ch").forEach((el) => io.observe(el));
    return () => {
      cancelled = true;
      removeEventListener("scroll", onScroll);
      io.disconnect();
      compass.current?.dispose();
      compass.current = null;
    };
  }, []);

  // A bússola acompanha o tema escolhido no botão do topo
  useEffect(() => {
    darkRef.current = dark;
    compass.current?.setDark(dark);
  }, [dark]);

  return (
    <div className="nl" ref={root}>
      <div className="nl-grain" aria-hidden="true" />
      <nav className="nl-nav">
        <Link href="/bem-vindo" className="nl-brand"><img src="/logo.svg" alt="" /><span><b>North</b>Finance</span></Link>
        <Link href="/simulador" className="nl-mono nl-hide-sm">Simulador</Link>
        <SiteThemeToggle className="nl-theme" />
        <Link href="/entrar" onClick={wipeTo} className="nl-nav-cta">Entrar</Link>
      </nav>

      <div className="nl-stage" ref={stage} aria-hidden="true" />
      <div className="nl-progress" aria-hidden="true"><i ref={bar} /></div>
      <div className="nl-counter nl-mono" aria-hidden="true" ref={counter}><span>01</span> / {String(CHAPTERS).padStart(2, "0")}</div>

      <main ref={main}>
        <section className="nl-ch">
          <p className="nl-kick"><i /><span className="nl-mono">{YEAR} · Um novo norte</span></p>
          <h1><Line>Seu dinheiro tem direção<i className="nl-dot">.</i></Line><Line dim>Agora você também.</Line></h1>
          <p className="nl-lead">O NorthFinance mostra para onde vai cada real, quanto falta para as suas metas e o que dá para guardar. Simples como anotar no celular.</p>
          <div className="nl-row">
            <Link href="/entrar" onClick={wipeTo} className="nl-btn">Começar agora</Link>
            <span className="nl-mono">Role para explorar ↓</span>
          </div>
        </section>

        <section className="nl-ch">
          <p className="nl-kick"><i /><span className="nl-mono">02 · Anote</span></p>
          <h2><Line>Três toques.</Line><Line dim>Ou só fale.</Line></h2>
          <p className="nl-lead">“Gastei 45 no mercado.” Pronto: valor, categoria e data no lugar certo.</p>
          <div className="nl-card">
            <p className="nl-step"><b>R$ 45,90</b> Mercado do bairro</p>
            <p className="nl-step"><b>Mercado</b> · hoje</p>
          </div>
        </section>

        <section className="nl-ch">
          <p className="nl-kick"><i /><span className="nl-mono">03 · Entenda</span></p>
          <h2><Line>Veja para onde</Line><Line dim>o mês está indo.</Line></h2>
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
          <h2><Line>Metas que enchem</Line><Line dim>na sua frente.</Line></h2>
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
          <h2><Line>O próximo passo</Line><Line dim>aponta para cá.</Line></h2>
          <p className="nl-lead">Gratuito e por convite: entre com a sua conta Google e peça o seu convite a quem já usa.</p>
          <div className="nl-row">
            <Link href="/entrar" onClick={wipeTo} className="nl-btn">Entrar no NorthFinance</Link>
          </div>
          <footer className="nl-mono nl-footer">NorthFinance · gratuito · feito no Brasil · <Link href="/termos">Termos</Link> · <Link href="/privacidade">Privacidade</Link></footer>
        </section>
      </main>
      {/* No celular, estes blocos vazios dão o "comprimento" da rolagem: um por capítulo, com encaixe */}
      <div className="nl-steps" aria-hidden="true">{Array.from({ length: CHAPTERS }, (_, i) => <i key={i} />)}</div>
      <div className="nl-wipe" aria-hidden="true" />
    </div>
  );
}

/** Uma linha do título dentro da "cortina": o texto sobe de trás dela quando o capítulo aparece. */
function Line({ children, dim }: { children: ReactNode; dim?: boolean }) {
  return <span className={`nl-line${dim ? " nl-line-dim" : ""}`}><span>{children}</span></span>;
}

/** Ao ir para a tela de entrar, uma faixa com a cor do app sobe e cobre a página; aí a próxima tela aparece. */
function useWipe() {
  const router = useRouter();
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    e.preventDefault();
    const href = e.currentTarget.getAttribute("href") ?? "/entrar";
    router.prefetch(href);
    document.querySelector(".nl-wipe")?.classList.add("go");
    setTimeout(() => router.push(href), 520);
  };
}
