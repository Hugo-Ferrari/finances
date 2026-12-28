export interface CategoriaDoMes {
  categoriaId: number | null;
  nome: string;
  valor: number;
  anterior: number;
  diferenca: number;
  /** Parte do total gasto (0 a 1) */
  percentual: number;
}

/** GET /resumo/mes */
export interface ResumoDoMes {
  mes: string;
  emAndamento: boolean;
  entradas: number;
  saidas: number;
  sobrou: number;
  guardado: number;
  metaValor: number;
  metaPercentual: number;
  lancamentos: number;
  comparacao: {
    mes: string;
    /** Mês em andamento: compara só até este dia. */
    ateODia: number | null;
    entradas: number;
    saidas: number;
    sobrou: number;
    diferencaEntradas: number;
    diferencaSaidas: number;
  } | null;
  categorias: CategoriaDoMes[];
  maiorAlta: CategoriaDoMes | null;
}

export type StatusAssinatura = "PENDENTE" | "CONFIRMADA" | "IGNORADA";

export interface Assinatura {
  chave: string;
  nome: string;
  valorMensal: number;
  valorAnual: number;
  ultimaCobranca: string;
  aumento: number;
  meses: number;
  status: StatusAssinatura;
  economiaAteDezembro: number;
}

/** GET /resumo/assinaturas */
export interface ResumoAssinaturas {
  assinaturas: Assinatura[];
  totalMensal: number;
  totalAnual: number;
  economiaAteDezembro: number;
  /** Null enquanto não há um mês completo de uso. */
  previsao: {
    ano: number;
    gastoAteAgora: number;
    mediaMensal: number;
    mesesUsadosNaMedia: number;
    mesesRestantes: number;
    totalPrevisto: number;
    proximos12Meses: number;
  } | null;
}

/** GET /notificacao */
export interface Aviso {
  chave: string;
  tipo: "conta" | "limite" | "resumo";
  titulo: string;
  texto: string;
  href: string;
  lida: boolean;
}
