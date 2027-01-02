"use client";
// Último recurso: se até o layout quebrar, mostra uma página mínima (sem depender do resto do app).
export default function ErroGeral({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="pt-BR">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100dvh", margin: 0, padding: 24, textAlign: "center" }}>
        <div>
          <h1 style={{ fontSize: 24, marginBottom: 8 }}>Algo deu errado</h1>
          <p style={{ color: "#667085", marginBottom: 20 }}>Os seus dados estão seguros. Tente de novo em alguns segundos.</p>
          <button type="button" onClick={reset} style={{ background: "#1f8f63", color: "#fff", border: 0, borderRadius: 14, padding: "14px 24px", fontWeight: 700, fontSize: 16 }}>
            Tentar de novo
          </button>
        </div>
      </body>
    </html>
  );
}
