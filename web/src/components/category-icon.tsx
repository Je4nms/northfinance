// Ícone desenhado de cada categoria, dentro de um círculo com a cor dela
import {
  ArrowDownLeft,
  Baby,
  Beer,
  Bike,
  BookOpen,
  Briefcase,
  Bus,
  Car,
  Cat,
  Church,
  Coffee,
  Dog,
  Dumbbell,
  Flower2,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  Heart,
  HeartPulse,
  House,
  Landmark,
  Laptop,
  Lightbulb,
  Music,
  Package,
  PawPrint,
  PiggyBank,
  Pill,
  Plane,
  Scissors,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Store,
  Trophy,
  Tv,
  UtensilsCrossed,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { createElement } from "react";

import { categoryColor, categoryName, CUSTOM_ICONS } from "@/lib/categories";

const ICONS: Record<string, LucideIcon> = {
  Mercado: ShoppingCart,
  Lazer: Gamepad2,
  Contas: Lightbulb,
  "Comida fora": UtensilsCrossed,
  Gasolina: Fuel,
  Transporte: Bus,
  Casa: House,
  Saúde: HeartPulse,
  Educação: GraduationCap,
  Assinaturas: Tv,
  Compras: ShoppingBag,
  Pets: PawPrint,
  Vendas: Store,
  Salário: Briefcase,
  "Pix recebido": ArrowDownLeft,
  Extra: Sparkles,
};

// Desenho de cada ícone que a pessoa pode escolher ao criar uma categoria (na mesma ordem de CUSTOM_ICONS)
const CUSTOM: LucideIcon[] = [
  Dumbbell, Pill, Gift, Scissors, BookOpen, Dog, Cat, Car, Beer, Coffee, Baby, Shirt,
  Plane, Music, Smartphone, Wrench, Church, Heart, PiggyBank, Landmark, Bike, Flower2, Laptop, Trophy,
];
export const CUSTOM_ICON_DRAWINGS = new Map<string, LucideIcon>(CUSTOM_ICONS.map((emoji, i) => [emoji, CUSTOM[i]]));

function iconOf(category: string): LucideIcon {
  const builtIn = ICONS[categoryName(category)];
  if (builtIn) return builtIn;
  const emoji = CUSTOM_ICONS.find((i) => category.startsWith(i + " "));
  return (emoji && CUSTOM_ICON_DRAWINGS.get(emoji)) || Package;
}

export function CategoryIcon({ category, size = 44 }: { category: string; size?: number }) {
  const color = categoryColor(category);
  return (
    <span
      className="flex flex-none items-center justify-center rounded-full"
      style={{ width: size, height: size, background: `${color}26`, color }}
    >
      {createElement(iconOf(category), { size: size * 0.45, strokeWidth: 2.2 })}
    </span>
  );
}

/** Versão pequena, sem círculo, para dentro das pílulas do Anotar */
export function CategoryGlyph({ category }: { category: string }) {
  return createElement(iconOf(category), { size: 16, strokeWidth: 2.2, style: { color: categoryColor(category) } });
}
