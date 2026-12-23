"use client";
// Página de apresentação (/bem-vindo), para quem ainda não entrou:
// ícone do NorthFinance em 3D (gira ao arrastar), 3 cores de tema que trocam a página inteira,
// e um celular que troca de tela conforme a pessoa rola.
// O 3D (three.js) só é baixado aqui, depois que a página aparece.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const THEMES = {
  norte: { label: "Norte", colors: ["#1e4fd6", "#22c55e"] },
  aurora: { label: "Aurora", colors: ["#7c3aed", "#ec4899"] },
  ouro: { label: "Ouro", colors: ["#a87a1c", "#f3d27a"] },
} as const;
type ThemeName = keyof typeof THEMES;

const SCREENS = [
  { src: "/landing/inicio.webp", alt: "Tela inicial do NorthFinance", kicker: "Início", title: ["Quanto sobrou,", "num olhar."] },
  { src: "/landing/metas.webp", alt: "Tela de metas", kicker: "Metas", title: ["Guarde para o que", "importa."] },
  { src: "/landing/anotar.webp", alt: "Tela de anotar", kicker: "Anotar", title: ["Anotou, pronto.", "Em 3 segundos."] },
];

const FEATURES = [
  { title: "Fale e pronto", text: "“Gastei 35 no mercado” vira lançamento sozinho.", icon: <><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0M12 17v5" /></> },
  { title: "Limite do mês", text: "O app avisa antes de você passar do ponto.", icon: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></> },
  { title: "Compras parceladas", text: "Cada parcela aparece no mês certo.", icon: <><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4" /></> },
  { title: "Seus dados são seus", text: "O app só anota. Não guarda nem movimenta dinheiro.", icon: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></> },
];

type Icon3D = { setColors: (c: readonly [string, string]) => void; nudge: () => void; dispose: () => void };

export function Landing() {
  const [theme, setTheme] = useState<ThemeName>("norte");
  const [screen, setScreen] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const story = useRef<HTMLElement>(null);
  const icon = useRef<Icon3D | null>(null);
  const [a, b] = THEMES[theme].colors;

  // Monta o 3D
  useEffect(() => {
    let cancelled = false;
    import("@/lib/landing-icon").then(({ createIcon }) => {
      if (cancelled || !stage.current) return;
      icon.current = createIcon(stage.current, THEMES.norte.colors);
    });
    return () => {
      cancelled = true;
      icon.current?.dispose();
      icon.current = null;
    };
  }, []);

  // Rolagem: qual tela o celular mostra
  useEffect(() => {
    function onScroll() {
      const el = story.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const p = Math.min(0.999, Math.max(0, -r.top / (r.height - innerHeight)));
      setScreen(Math.floor(p * SCREENS.length));
    }
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => removeEventListener("scroll", onScroll);
  }, []);

  function choose(name: ThemeName) {
    setTheme(name);
    icon.current?.setColors(THEMES[name].colors);
    icon.current?.nudge();
  }

  return (
    <div className="lp" style={{ "--a": a, "--b": b } as React.CSSProperties}>
      <div className="lp-glow" />
      <div className="lp-grain" />

      <nav className="lp-nav">
        <span className="lp-brand"><img src="/logo.svg" alt="" /><span><b>North</b>Finance</span></span>
        <Link className="lp-nav-cta" href="/entrar">Entrar</Link>
      </nav>

      <section className="lp-hero">
        <div className="lp-stage" ref={stage}>
          <div className="lp-hint">↔ arraste para girar</div>
        </div>
        <div className="lp-copy">
          <span className="lp-kicker"><i /> Finanças sem complicação</span>
          <h1>Seu dinheiro,<br /><span className="lp-grad">com direção.</span></h1>
          <p className="lp-lead">Anote em segundos, veja para onde vai cada real e chegue nas suas metas.</p>
          <div className="lp-ctas">
            <Link className="lp-btn lp-btn-main" href="/entrar">Começar agora →</Link>
            <a className="lp-btn lp-btn-ghost" href="#como">Ver como funciona</a>
          </div>
          <div className="lp-themes" role="group" aria-label="Cor da página">
            <span>Cor</span>
            {(Object.keys(THEMES) as ThemeName[]).map((name) => (
              <button
                key={name}
                type="button"
                className="lp-sw"
                aria-label={THEMES[name].label}
                aria-pressed={theme === name}
                onClick={() => choose(name)}
                style={{ background: `linear-gradient(135deg, ${THEMES[name].colors[0]}, ${THEMES[name].colors[1]})` }}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="lp-story" id="como" ref={story}>
        <div className="lp-sticky">
          <div className="lp-caps">
            {SCREENS.map((s, i) => (
              <div key={s.kicker} className={`lp-cap${i === screen ? " on" : ""}`} aria-hidden={i !== screen}>
                <small className="lp-grad">{s.kicker}</small>
                <h2>{s.title[0]}<br />{s.title[1]}</h2>
              </div>
            ))}
          </div>
          <div className="lp-phone">
            <div className="lp-island" />
            <div className="lp-screen">
              <div className="lp-status"><span>9:41</span><i /></div>
              {SCREENS.map((s, i) => (
                <img key={s.src} src={s.src} alt={s.alt} className={i === screen ? "on" : ""} loading={i === 0 ? "eager" : "lazy"} />
              ))}
            </div>
          </div>
          <div className="lp-dots" aria-hidden="true">
            {SCREENS.map((s, i) => <i key={s.src} className={i === screen ? "on" : ""} />)}
          </div>
        </div>
      </section>

      <section className="lp-features">
        <h3>Feito para ser<br /><span className="lp-grad">simples de verdade.</span></h3>
        {FEATURES.map((f) => (
          <div key={f.title} className="lp-f">
            <div className="lp-ic"><svg viewBox="0 0 24 24">{f.icon}</svg></div>
            <div><b>{f.title}</b><p>{f.text}</p></div>
          </div>
        ))}
      </section>

      <Link className="lp-sim" href="/simulador">
        <span><b>Quanto dá pra juntar?</b><small>Simule em 10 segundos</small></span>
        <span aria-hidden="true">→</span>
      </Link>

      <section className="lp-final">
        <h3>Comece hoje.<br /><span className="lp-grad">Simples assim.</span></h3>
        <p>Entre com sua conta Google. O acesso é por convite: peça o seu a quem já usa.</p>
        <Link className="lp-btn lp-btn-main" href="/entrar">Começar agora →</Link>
      </section>
      <footer className="lp-footer">
        NorthFinance · feito no Brasil · <Link href="/privacidade">Privacidade</Link>
      </footer>
    </div>
  );
}
