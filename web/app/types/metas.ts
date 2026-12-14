export type StatusMes = "SEM_RENDA" | "NO_RITMO" | "PERTO" | "EM_RISCO" | "NEGATIVO";
export type StatusObjetivo = "CONCLUIDO" | "NO_RITMO" | "ATRASADO" | "VENCIDO" | "SEM_PRAZO";
export type TipoAlerta = "sucesso" | "atencao" | "perigo" | "info";
export type CategoriaConquista = "inicio" | "metas" | "guardar" | "objetivos" | "controle";
export type NivelConquista = "bronze" | "prata" | "ouro" | "diamante";
export type FormatoConquista = "numero" | "moeda" | "meses" | "dias";

export interface MesAtual {
  competencia: string;
  entradas: number;
  saidas: number;
  economia: number;
  taxa: number | null;
  entradasPendentes: number;
  saidasPendentes: number;
  projecao: number;
  metaValor: number;
  falta: number;
  folga: number;
  /** Depósitos - retiradas em caixinhas no mês */
  guardado: number;
  /** guardado / metaValor (0 a 1) */
  progresso: number;
  aguardandoRenda: boolean;
  diasRestantes: number;
  status: StatusMes;
}

export interface MesFechado {
  competencia: string;
  entradas: number;
  saidas: number;
  economia: number;
  taxa: number | null;
  metaValor: number;
  /** null = mês sem movimentação */
  bateu: boolean | null;
}

export interface Fechamento extends MesFechado {
  maiorEstouro: { nome: string; excesso: number } | null;
}

export interface Sequencia {
  atual: number;
  melhor: number;
  mesAtualNoRitmo: boolean;
}

export interface Objetivo {
  caixinhaId: number;
  nome: string;
  saldo: number;
  valorMeta: number;
  dataAlvo: string | null;
  progresso: number;
  falta: number;
  mesesRestantes: number | null;
  porMes: number | null;
  ritmoMensal: number;
  previsao: string | null;
  status: StatusObjetivo;
}

export interface Alerta {
  id: string;
  tipo: TipoAlerta;
  titulo: string;
  texto: string;
  link?: string;
}

export interface Conquista {
  codigo: string;
  titulo: string;
  descricao: string;
  icone: string;
  categoria: CategoriaConquista;
  nivel: NivelConquista;
  formato: FormatoConquista;
  atual: number;
  alvo: number;
  progresso: number;
  desbloqueada: boolean;
  desbloqueadaEm: string | null;
  nova: boolean;
}

export interface ResumoMetas {
  hoje: string;
  metaPercentual: number;
  mesAtual: MesAtual;
  sequencia: Sequencia;
  historico: MesFechado[];
  fechamento: Fechamento | null;
  objetivos: Objetivo[];
  alertas: Alerta[];
  conquistas: Conquista[];
}
