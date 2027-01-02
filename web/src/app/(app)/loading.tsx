// Aparece na hora em que a pessoa toca numa aba, enquanto a tela nova carrega.
// Cada aba tem o seu loading.tsx com o próprio esqueleto; este vale para o Início.
import { HomeSkeleton } from "@/components/skeletons";

export default function Loading() {
  return <HomeSkeleton />;
}
