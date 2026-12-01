import {
  Award,
  Banknote,
  BookOpen,
  Building2,
  Cake,
  CalendarCheck,
  CalendarClock,
  CheckCheck,
  CircleCheck,
  Clock,
  Coins,
  Crown,
  Flag,
  Flame,
  Gem,
  HeartPulse,
  Landmark,
  LayoutGrid,
  Library,
  ListChecks,
  Lock,
  LockOpen,
  LucideIcon,
  Map as MapIcon,
  Medal,
  Mountain,
  PenLine,
  PiggyBank,
  ReceiptText,
  Rocket,
  Scale,
  Shield,
  ShieldCheck,
  Sprout,
  Star,
  Sun,
  Sunrise,
  Tags,
  Target,
  TrendingUp,
  Trophy,
  Wallet,
  Zap,
} from "lucide-react";
import { formatarMoeda } from "@/app/lib/formatters";
import { nomeDoMes } from "@/app/lib/financas";
import {
  CategoriaConquista,
  Conquista,
  NivelConquista,
  StatusObjetivo,
} from "@/app/types/metas";

/** O ícone vem da API pelo nome (nomes desconhecidos caem no troféu). */
export const ICONES: Record<string, LucideIcon> = {
  Award, Banknote, BookOpen, Building2, Cake, CalendarCheck, CalendarClock, CheckCheck,
  CircleCheck, Clock, Coins, Crown, Flag, Flame, Gem, HeartPulse, Landmark, LayoutGrid,
  Library, ListChecks, Lock, LockOpen, Map: MapIcon, Medal, Mountain, PenLine, PiggyBank, ReceiptText,
  Rocket, Scale, Shield, ShieldCheck, Sprout, Star, Sun, Sunrise, Tags, Target, TrendingUp,
  Trophy, Wallet, Zap,
};


export const NOMES_CATEGORIA: Record<CategoriaConquista, string> = {
  inicio: "Primeiros passos",
  metas: "Meta do mês",
  guardar: "Dinheiro guardado",
  objetivos: "Objetivos",
  controle: "Controle de gastos",
};

export const ORDEM_CATEGORIA: CategoriaConquista[] = ["metas", "guardar", "objetivos", "controle", "inicio"];

export const NOMES_NIVEL: Record<NivelConquista, string> = {
  bronze: "Bronze",
  prata: "Prata",
  ouro: "Ouro",
  diamante: "Diamante",
};

const moedaCurta = (v: number) =>
  formatarMoeda(v).replace(/,00$/, "");

/** "R$ 350 de R$ 1.000", "1,4 de 3 meses", "45 de 100". */
export function progressoConquista(c: Pick<Conquista, "atual" | "alvo" | "formato">): string {
  const atual = Math.min(c.atual, c.alvo);
  switch (c.formato) {
    case "moeda":
      return `${moedaCurta(Math.floor(atual))} de ${moedaCurta(c.alvo)}`;
    case "meses": {
      const n = Number.isInteger(atual) ? atual : Math.floor(atual * 10) / 10;
      return `${n.toLocaleString("pt-BR")} de ${c.alvo} ${c.alvo === 1 ? "mês" : "meses"}`;
    }
    case "dias":
      return `${Math.floor(atual)} de ${c.alvo} dias`;
    default:
      return `${Math.floor(atual).toLocaleString("pt-BR")} de ${c.alvo.toLocaleString("pt-BR")}`;
  }
}

/** "dez. de 2026" a partir de AAAA-MM. */
export function mesAno(competencia: string): string {
  return `${nomeDoMes(competencia, "short").toLowerCase()}. de ${competencia.slice(0, 4)}`;
}

export const STATUS_OBJETIVO: Record<StatusObjetivo, { rotulo: string; classe: string; barra: string }> = {
  CONCLUIDO: { rotulo: "Concluído", classe: "bg-income-light text-income", barra: "bg-income" },
  NO_RITMO: { rotulo: "No ritmo", classe: "bg-accent-light text-accent", barra: "bg-accent" },
  ATRASADO: { rotulo: "Atrasado", classe: "bg-warning-light text-warning", barra: "bg-warning" },
  VENCIDO: { rotulo: "Prazo vencido", classe: "bg-expense-light text-expense", barra: "bg-expense" },
  SEM_PRAZO: { rotulo: "Sem prazo", classe: "bg-surface-dim text-muted", barra: "bg-accent" },
};
