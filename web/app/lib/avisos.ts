import { CalendarClock, FileBarChart, Gauge, LucideIcon } from "lucide-react";
import { Aviso } from "../types/resumo";

/** Ícone e cor de cada tipo de aviso (sino do topo e tela Avisos). */
export const ICONES_AVISO: Record<Aviso["tipo"], { Icone: LucideIcon; cor: string }> = {
  conta: { Icone: CalendarClock, cor: "bg-expense-light text-expense" },
  limite: { Icone: Gauge, cor: "bg-warning-light text-warning" },
  resumo: { Icone: FileBarChart, cor: "bg-accent-light text-accent" },
};
