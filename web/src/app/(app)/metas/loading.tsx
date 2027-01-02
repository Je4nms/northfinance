// Enquanto a tela carrega: o topo já aparece como é, e o miolo em esqueleto
import { Brand } from "@/components/brand";
import { GoalsSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <div className="space-y-5">
      <Brand />
      <h1 className="text-3xl font-extrabold tracking-tight">Metas</h1>
      <GoalsSkeleton />
    </div>
  );
}
