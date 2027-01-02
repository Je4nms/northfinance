// Telas esqueleto: enquanto os dados chegam, mostra o formato da tela em blocos cinza.
// Cada esqueleto tem o tamanho da tela real, para nada "pular" quando os dados aparecem.
// O brilho que passa nos blocos para quando o celular pede menos movimento (globals.css).

function Bone({ className = "" }: { className?: string }) {
  // Cantos: rounded-lg por padrão, a não ser que o bloco peça outro (rounded-full, rounded-2xl...)
  const corners = className.includes("rounded-") ? "" : "rounded-lg";
  return <div aria-hidden className={`nf-bone ${corners} ${className}`} />;
}

/** Envolve o esqueleto: leitores de tela ouvem "Carregando" uma vez, e não cada bloco. */
function Loading({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div role="status" aria-label="Carregando" className={className}>
      {children}
    </div>
  );
}

/** Uma linha de lançamento: ícone, nome e categoria, valor. */
function RowBone() {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <Bone className="h-11 w-11 shrink-0 rounded-full" />
      <div className="flex-1 space-y-2">
        <Bone className="h-4 w-2/5" />
        <Bone className="h-3 w-1/4" />
      </div>
      <Bone className="h-4 w-20" />
    </div>
  );
}

/** Início: saudação, mês, saldo, ganhos e gastos, e os últimos lançamentos. */
export function HomeSkeleton() {
  return (
    <Loading className="space-y-5">
      <div className="flex items-center gap-3">
        <Bone className="h-14 w-14 rounded-full" />
        <div className="flex-1 space-y-2">
          <Bone className="h-5 w-28" />
          <Bone className="h-5 w-20" />
        </div>
        <Bone className="h-14 w-14 rounded-full" />
      </div>
      <Bone className="mx-auto h-5 w-40" />
      <div className="space-y-3 pt-2">
        <Bone className="h-4 w-28" />
        <Bone className="h-12 w-3/4" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Bone className="h-[84px] rounded-3xl" />
        <Bone className="h-[84px] rounded-3xl" />
      </div>
      <Bone className="h-12 rounded-2xl" />
      <div className="space-y-1 pt-2">
        <Bone className="mb-2 h-4 w-36" />
        <RowBone />
        <RowBone />
        <RowBone />
      </div>
    </Loading>
  );
}

/** Extrato (só o miolo, abaixo do título): abas, mês, filtros e a lista. */
export function StatementSkeleton() {
  return (
    <Loading className="space-y-4">
      <Bone className="h-12 rounded-2xl" />
      <Bone className="mx-auto h-5 w-40" />
      <div className="flex gap-2">
        <Bone className="h-10 w-20 rounded-xl" />
        <Bone className="h-10 w-20 rounded-xl" />
        <Bone className="h-10 w-20 rounded-xl" />
      </div>
      <Bone className="h-4 w-3/4" />
      <div className="space-y-1">
        <Bone className="mb-2 h-3 w-12" />
        {Array.from({ length: 6 }, (_, i) => <RowBone key={i} />)}
      </div>
    </Loading>
  );
}

/** Metas (só o miolo): total guardado e os cartões com a barra. */
export function GoalsSkeleton() {
  return (
    <Loading className="space-y-5">
      <Bone className="h-[124px] rounded-3xl" />
      <div className="flex items-center justify-between">
        <Bone className="h-5 w-28" />
        <Bone className="h-4 w-24" />
      </div>
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex gap-3">
          <Bone className="h-11 w-11 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2.5">
            <div className="flex justify-between">
              <Bone className="h-4 w-2/5" />
              <Bone className="h-4 w-16" />
            </div>
            <Bone className="h-2.5 w-full rounded-full" />
            <Bone className="h-3 w-1/2" />
          </div>
        </div>
      ))}
      <Bone className="h-14 rounded-2xl" />
    </Loading>
  );
}

/** Anotar e Editar (só o miolo): tipo, valor, categoria, data e botão. */
export function FormSkeleton() {
  return (
    <Loading className="space-y-5">
      <Bone className="h-14 rounded-2xl" />
      <div className="space-y-3">
        <Bone className="h-4 w-14" />
        <Bone className="h-12 w-1/2" />
      </div>
      <div className="space-y-3">
        <Bone className="h-4 w-20" />
        <Bone className="h-16 rounded-2xl" />
      </div>
      <div className="space-y-3">
        <Bone className="h-4 w-36" />
        <Bone className="h-14 rounded-2xl" />
      </div>
      <div className="flex gap-2">
        <Bone className="h-12 w-24 rounded-2xl" />
        <Bone className="h-12 w-28 rounded-2xl" />
        <Bone className="h-12 w-32 rounded-2xl" />
      </div>
      <Bone className="h-14 rounded-2xl" />
    </Loading>
  );
}

/** Menu: foto, nome, e-mail e a lista de opções. */
export function MenuSkeleton() {
  return (
    <Loading className="space-y-5">
      <div className="flex flex-col items-center gap-3 pt-2">
        <Bone className="h-24 w-24 rounded-full" />
        <Bone className="h-6 w-44" />
        <Bone className="h-4 w-36" />
      </div>
      <div className="rounded-3xl border border-line">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 border-b border-line px-4 py-3.5 last:border-b-0">
            <Bone className="h-10 w-10 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Bone className="h-4 w-2/5" />
              <Bone className="h-3 w-3/5" />
            </div>
          </div>
        ))}
      </div>
    </Loading>
  );
}

/** Importar (só o miolo): título, texto e a área de escolher o arquivo. */
export function ImportSkeleton() {
  return (
    <Loading className="space-y-5">
      <Bone className="h-8 w-3/5" />
      <Bone className="h-4 w-full" />
      <Bone className="h-4 w-4/5" />
      <Bone className="h-40 rounded-3xl" />
    </Loading>
  );
}
