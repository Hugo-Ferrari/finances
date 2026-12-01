/**
 * Conquistas (funções puras, sem banco).
 *
 * Cada conquista mede um número (`medir`) e é desbloqueada quando ele chega
 * no `alvo`. Quem guarda as desbloqueadas é o serviço: depois de ganha, a
 * conquista fica, mesmo que o número caia (ex.: saldo das caixinhas).
 */

import {
  competenciaDe,
  ocorrenciasEntre,
  RecorrenteCalc,
  somarCompetencia,
  ultimaCompetencia,
  diasEntre,
} from 'src/planejamento/calendario';
import {
  CaixinhaMeta,
  EntradaMetas,
  gastosDoMes,
  MesFechado,
  Objetivo,
  sequencias,
} from './metas';

export type CategoriaConquista =
  'inicio' | 'metas' | 'guardar' | 'objetivos' | 'controle';
export type NivelConquista = 'bronze' | 'prata' | 'ouro' | 'diamante';
export type FormatoConquista = 'numero' | 'moeda' | 'meses' | 'dias';

export interface ContextoConquistas {
  totalTransacoes: number;
  totalCategorias: number;
  diasDeUso: number;
  orcamentos: number;
  contasFixas: number;
  temSalario: boolean;
  parcelasQuitadas: number;
  caixinhas: CaixinhaMeta[];
  guardado: number;
  rendimentoTotal: number;
  objetivosDefinidos: number;
  objetivosConcluidos: number;
  /** Saldo das caixinhas dividido pelo gasto médio mensal */
  mesesDeReserva: number;
  mesesBatidos: number;
  melhorSequencia: number;
  mesesNoAzul: number;
  maiorTaxa: number;
  meta: number;
  /** Algum mês guardou pelo menos o dobro da meta */
  dobrouMeta: boolean;
  mesesSemEstouro: number;
  melhorSequenciaSemEstouro: number;
  mesesContasEmDia: number;
  melhorSequenciaContasEmDia: number;
}

interface DefConquista {
  codigo: string;
  titulo: string;
  descricao: string;
  icone: string;
  categoria: CategoriaConquista;
  nivel: NivelConquista;
  formato: FormatoConquista;
  alvo: number;
  medir: (c: ContextoConquistas) => number;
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
}

const sim = (b: boolean) => (b ? 1 : 0);

export const CONQUISTAS: DefConquista[] = [
  // ── Primeiros passos ──
  {
    codigo: 'primeiro-registro',
    titulo: 'Primeiro registro',
    descricao: 'Registre sua primeira transação.',
    icone: 'PenLine',
    categoria: 'inicio',
    nivel: 'bronze',
    formato: 'numero',
    alvo: 1,
    medir: (c) => c.totalTransacoes,
  },
  {
    codigo: 'registro-100',
    titulo: 'Organizado',
    descricao: 'Registre 100 transações.',
    icone: 'ListChecks',
    categoria: 'inicio',
    nivel: 'prata',
    formato: 'numero',
    alvo: 100,
    medir: (c) => c.totalTransacoes,
  },
  {
    codigo: 'registro-500',
    titulo: 'Contador de bolso',
    descricao: 'Registre 500 transações.',
    icone: 'BookOpen',
    categoria: 'inicio',
    nivel: 'ouro',
    formato: 'numero',
    alvo: 500,
    medir: (c) => c.totalTransacoes,
  },
  {
    codigo: 'registro-1000',
    titulo: 'Arquivo vivo',
    descricao: 'Registre 1.000 transações.',
    icone: 'Library',
    categoria: 'inicio',
    nivel: 'diamante',
    formato: 'numero',
    alvo: 1000,
    medir: (c) => c.totalTransacoes,
  },
  {
    codigo: 'categorias-5',
    titulo: 'Tudo no lugar',
    descricao: 'Tenha 5 categorias para organizar seus gastos.',
    icone: 'Tags',
    categoria: 'inicio',
    nivel: 'bronze',
    formato: 'numero',
    alvo: 5,
    medir: (c) => c.totalCategorias,
  },
  {
    codigo: 'conta-fixa',
    titulo: 'Sem surpresas',
    descricao: 'Cadastre uma conta fixa no planejamento.',
    icone: 'CalendarClock',
    categoria: 'inicio',
    nivel: 'bronze',
    formato: 'numero',
    alvo: 1,
    medir: (c) => c.contasFixas,
  },
  {
    codigo: 'salario',
    titulo: 'Dia do pagamento',
    descricao: 'Cadastre seu salário no planejamento.',
    icone: 'Wallet',
    categoria: 'inicio',
    nivel: 'bronze',
    formato: 'numero',
    alvo: 1,
    medir: (c) => sim(c.temSalario),
  },
  {
    codigo: 'um-mes',
    titulo: 'Criando o hábito',
    descricao: 'Use o app por 30 dias.',
    icone: 'Sunrise',
    categoria: 'inicio',
    nivel: 'bronze',
    formato: 'dias',
    alvo: 30,
    medir: (c) => c.diasDeUso,
  },
  {
    codigo: 'um-ano',
    titulo: 'Um ano de casa',
    descricao: 'Use o app por um ano.',
    icone: 'Cake',
    categoria: 'inicio',
    nivel: 'ouro',
    formato: 'dias',
    alvo: 365,
    medir: (c) => c.diasDeUso,
  },

  // ── Meta do mês ──
  {
    codigo: 'meta-1',
    titulo: 'Meta batida',
    descricao: 'Feche um mês batendo a meta de economia.',
    icone: 'CircleCheck',
    categoria: 'metas',
    nivel: 'bronze',
    formato: 'meses',
    alvo: 1,
    medir: (c) => c.mesesBatidos,
  },
  {
    codigo: 'sequencia-3',
    titulo: 'Pegando fogo',
    descricao: 'Bata a meta 3 meses seguidos.',
    icone: 'Flame',
    categoria: 'metas',
    nivel: 'prata',
    formato: 'meses',
    alvo: 3,
    medir: (c) => c.melhorSequencia,
  },
  {
    codigo: 'sequencia-6',
    titulo: 'Imparável',
    descricao: 'Bata a meta 6 meses seguidos.',
    icone: 'Zap',
    categoria: 'metas',
    nivel: 'ouro',
    formato: 'meses',
    alvo: 6,
    medir: (c) => c.melhorSequencia,
  },
  {
    codigo: 'sequencia-12',
    titulo: 'Um ano de disciplina',
    descricao: 'Bata a meta 12 meses seguidos.',
    icone: 'Crown',
    categoria: 'metas',
    nivel: 'diamante',
    formato: 'meses',
    alvo: 12,
    medir: (c) => c.melhorSequencia,
  },
  {
    codigo: 'metas-10',
    titulo: 'Constância',
    descricao: 'Bata a meta em 10 meses (não precisa ser seguido).',
    icone: 'CalendarCheck',
    categoria: 'metas',
    nivel: 'ouro',
    formato: 'meses',
    alvo: 10,
    medir: (c) => c.mesesBatidos,
  },
  {
    codigo: 'meta-dobrada',
    titulo: 'Acima e além',
    descricao: 'Guarde o dobro da sua meta em um mês.',
    icone: 'Rocket',
    categoria: 'metas',
    nivel: 'ouro',
    formato: 'numero',
    alvo: 1,
    medir: (c) => sim(c.dobrouMeta),
  },
  {
    codigo: 'metade-renda',
    titulo: 'Poupador raiz',
    descricao: 'Guarde metade de tudo que entrou em um mês.',
    icone: 'Star',
    categoria: 'metas',
    nivel: 'diamante',
    formato: 'numero',
    alvo: 1,
    medir: (c) => sim(c.maiorTaxa >= 0.5),
  },
  {
    codigo: 'no-azul',
    titulo: 'No azul',
    descricao: 'Feche um mês com mais entradas do que saídas.',
    icone: 'Sun',
    categoria: 'metas',
    nivel: 'bronze',
    formato: 'meses',
    alvo: 1,
    medir: (c) => c.mesesNoAzul,
  },
  {
    codigo: 'no-azul-6',
    titulo: 'Saúde financeira',
    descricao: 'Feche 6 meses no azul.',
    icone: 'HeartPulse',
    categoria: 'metas',
    nivel: 'prata',
    formato: 'meses',
    alvo: 6,
    medir: (c) => c.mesesNoAzul,
  },
  {
    codigo: 'no-azul-12',
    titulo: 'Contas equilibradas',
    descricao: 'Feche 12 meses no azul.',
    icone: 'Scale',
    categoria: 'metas',
    nivel: 'ouro',
    formato: 'meses',
    alvo: 12,
    medir: (c) => c.mesesNoAzul,
  },

  // ── Dinheiro guardado ──
  {
    codigo: 'primeira-caixinha',
    titulo: 'Cofrinho aberto',
    descricao: 'Crie sua primeira caixinha.',
    icone: 'PiggyBank',
    categoria: 'guardar',
    nivel: 'bronze',
    formato: 'numero',
    alvo: 1,
    medir: (c) => c.caixinhas.length,
  },
  {
    codigo: 'guardado-1k',
    titulo: 'Primeiro milhar',
    descricao: 'Tenha R$ 1.000 guardados nas caixinhas.',
    icone: 'Coins',
    categoria: 'guardar',
    nivel: 'bronze',
    formato: 'moeda',
    alvo: 1_000,
    medir: (c) => c.guardado,
  },
  {
    codigo: 'guardado-5k',
    titulo: 'Cofre engordando',
    descricao: 'Tenha R$ 5.000 guardados nas caixinhas.',
    icone: 'Banknote',
    categoria: 'guardar',
    nivel: 'prata',
    formato: 'moeda',
    alvo: 5_000,
    medir: (c) => c.guardado,
  },
  {
    codigo: 'guardado-10k',
    titulo: 'Cinco dígitos',
    descricao: 'Tenha R$ 10.000 guardados nas caixinhas.',
    icone: 'Landmark',
    categoria: 'guardar',
    nivel: 'prata',
    formato: 'moeda',
    alvo: 10_000,
    medir: (c) => c.guardado,
  },
  {
    codigo: 'guardado-50k',
    titulo: 'Patrimônio de respeito',
    descricao: 'Tenha R$ 50.000 guardados nas caixinhas.',
    icone: 'Building2',
    categoria: 'guardar',
    nivel: 'ouro',
    formato: 'moeda',
    alvo: 50_000,
    medir: (c) => c.guardado,
  },
  {
    codigo: 'guardado-100k',
    titulo: 'Seis dígitos',
    descricao: 'Tenha R$ 100.000 guardados nas caixinhas.',
    icone: 'Gem',
    categoria: 'guardar',
    nivel: 'diamante',
    formato: 'moeda',
    alvo: 100_000,
    medir: (c) => c.guardado,
  },
  {
    codigo: 'rendimento-100',
    titulo: 'Dinheiro trabalhando',
    descricao: 'Receba R$ 100 de rendimento nas caixinhas.',
    icone: 'TrendingUp',
    categoria: 'guardar',
    nivel: 'prata',
    formato: 'moeda',
    alvo: 100,
    medir: (c) => c.rendimentoTotal,
  },
  {
    codigo: 'rendimento-1000',
    titulo: 'Juros compostos',
    descricao: 'Receba R$ 1.000 de rendimento nas caixinhas.',
    icone: 'Sprout',
    categoria: 'guardar',
    nivel: 'ouro',
    formato: 'moeda',
    alvo: 1_000,
    medir: (c) => c.rendimentoTotal,
  },
  {
    codigo: 'reserva-3',
    titulo: 'Colchão de segurança',
    descricao: 'Guarde o equivalente a 3 meses dos seus gastos.',
    icone: 'Shield',
    categoria: 'guardar',
    nivel: 'prata',
    formato: 'meses',
    alvo: 3,
    medir: (c) => c.mesesDeReserva,
  },
  {
    codigo: 'reserva-6',
    titulo: 'Reserva completa',
    descricao: 'Guarde o equivalente a 6 meses dos seus gastos.',
    icone: 'ShieldCheck',
    categoria: 'guardar',
    nivel: 'ouro',
    formato: 'meses',
    alvo: 6,
    medir: (c) => c.mesesDeReserva,
  },
  {
    codigo: 'reserva-12',
    titulo: 'Paz de espírito',
    descricao: 'Guarde o equivalente a 12 meses dos seus gastos.',
    icone: 'Mountain',
    categoria: 'guardar',
    nivel: 'diamante',
    formato: 'meses',
    alvo: 12,
    medir: (c) => c.mesesDeReserva,
  },

  // ── Objetivos ──
  {
    codigo: 'primeiro-objetivo',
    titulo: 'Sonho com prazo',
    descricao: 'Defina um objetivo em uma caixinha.',
    icone: 'Flag',
    categoria: 'objetivos',
    nivel: 'bronze',
    formato: 'numero',
    alvo: 1,
    medir: (c) => c.objetivosDefinidos,
  },
  {
    codigo: 'objetivos-3',
    titulo: 'Planejador',
    descricao: 'Tenha 3 caixinhas com objetivo.',
    icone: 'Map',
    categoria: 'objetivos',
    nivel: 'prata',
    formato: 'numero',
    alvo: 3,
    medir: (c) => c.objetivosDefinidos,
  },
  {
    codigo: 'objetivo-concluido',
    titulo: 'Missão cumprida',
    descricao: 'Conclua um objetivo.',
    icone: 'Trophy',
    categoria: 'objetivos',
    nivel: 'prata',
    formato: 'numero',
    alvo: 1,
    medir: (c) => c.objetivosConcluidos,
  },
  {
    codigo: 'objetivos-concluidos-3',
    titulo: 'Realizador',
    descricao: 'Conclua 3 objetivos.',
    icone: 'Medal',
    categoria: 'objetivos',
    nivel: 'ouro',
    formato: 'numero',
    alvo: 3,
    medir: (c) => c.objetivosConcluidos,
  },

  // ── Controle de gastos ──
  {
    codigo: 'primeiro-orcamento',
    titulo: 'Limite definido',
    descricao: 'Defina o orçamento de uma categoria.',
    icone: 'Target',
    categoria: 'controle',
    nivel: 'bronze',
    formato: 'numero',
    alvo: 1,
    medir: (c) => c.orcamentos,
  },
  {
    codigo: 'orcamentos-5',
    titulo: 'Orçamento completo',
    descricao: 'Defina o orçamento de 5 categorias.',
    icone: 'LayoutGrid',
    categoria: 'controle',
    nivel: 'prata',
    formato: 'numero',
    alvo: 5,
    medir: (c) => c.orcamentos,
  },
  {
    codigo: 'sem-estouro',
    titulo: 'Dentro do limite',
    descricao: 'Feche um mês sem estourar nenhum orçamento.',
    icone: 'CheckCheck',
    categoria: 'controle',
    nivel: 'bronze',
    formato: 'meses',
    alvo: 1,
    medir: (c) => c.mesesSemEstouro,
  },
  {
    codigo: 'sem-estouro-3',
    titulo: 'Rédea curta',
    descricao: 'Fique 3 meses seguidos sem estourar orçamentos.',
    icone: 'Lock',
    categoria: 'controle',
    nivel: 'prata',
    formato: 'meses',
    alvo: 3,
    medir: (c) => c.melhorSequenciaSemEstouro,
  },
  {
    codigo: 'sem-estouro-6',
    titulo: 'Mestre do orçamento',
    descricao: 'Fique 6 meses seguidos sem estourar orçamentos.',
    icone: 'Award',
    categoria: 'controle',
    nivel: 'ouro',
    formato: 'meses',
    alvo: 6,
    medir: (c) => c.melhorSequenciaSemEstouro,
  },
  {
    codigo: 'contas-em-dia',
    titulo: 'Contas em dia',
    descricao: 'Feche um mês com todas as contas fixas resolvidas.',
    icone: 'ReceiptText',
    categoria: 'controle',
    nivel: 'bronze',
    formato: 'meses',
    alvo: 1,
    medir: (c) => c.mesesContasEmDia,
  },
  {
    codigo: 'contas-em-dia-6',
    titulo: 'Pontualidade',
    descricao: 'Fique 6 meses seguidos com as contas fixas em dia.',
    icone: 'Clock',
    categoria: 'controle',
    nivel: 'prata',
    formato: 'meses',
    alvo: 6,
    medir: (c) => c.melhorSequenciaContasEmDia,
  },
  {
    codigo: 'parcela-quitada',
    titulo: 'Livre de parcelas',
    descricao: 'Quite todas as parcelas de uma compra parcelada.',
    icone: 'LockOpen',
    categoria: 'controle',
    nivel: 'prata',
    formato: 'numero',
    alvo: 1,
    medir: (c) => c.parcelasQuitadas,
  },
];

function ultimoDia(competencia: string): string {
  const [a, m] = competencia.split('-').map(Number);
  const d = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${competencia}-${String(d).padStart(2, '0')}`;
}

/** Compra parcelada com todas as parcelas resolvidas e pelo menos uma paga. */
export function parcelamentoQuitado(r: RecorrenteCalc): boolean {
  const ultima = ultimaCompetencia(r);
  if (ultima === null || r.tipo !== 'SAIDA') return false;
  const lista = ocorrenciasEntre(r, r.inicio, ultimoDia(ultima));
  return (
    lista.length > 0 &&
    lista.every((o) => o.status !== 'PENDENTE') &&
    lista.some((o) => o.status === 'PAGA')
  );
}

/** Para cada mês fechado com contas fixas: todas foram pagas ou puladas? */
export function mesesContasEmDia(
  recorrentes: RecorrenteCalc[],
  meses: string[],
): boolean[] {
  const saidas = recorrentes.filter((r) => r.tipo === 'SAIDA');
  const resultado: boolean[] = [];
  for (const competencia of meses) {
    const ocorrencias = saidas
      // Meses antes do cadastro não contam (já tinham sido pagos fora do app).
      .filter((r) => competenciaDe(r.criadoEm) <= competencia)
      .flatMap((r) =>
        ocorrenciasEntre(r, `${competencia}-01`, ultimoDia(competencia)),
      );
    if (ocorrencias.length)
      resultado.push(ocorrencias.every((o) => o.status !== 'PENDENTE'));
  }
  return resultado;
}

export function montarContexto(
  entrada: EntradaMetas,
  meses: MesFechado[],
  objetivos: Objetivo[],
  extras: { totalCategorias: number },
): ContextoConquistas {
  const meta = entrada.metaPercentual / 100;
  const comDados = meses.filter((m) => m.bateu !== null);
  const ultimos = comDados.slice(-3);
  const gastoMedio = ultimos.length
    ? ultimos.reduce((t, m) => t + m.saidas, 0) / ultimos.length
    : 0;
  const guardado = entrada.caixinhas.reduce((t, c) => t + c.saldo, 0);

  const primeiraData = entrada.transacoes.reduce<string | null>(
    (menor, t) => (menor === null || t.data < menor ? t.data : menor),
    null,
  );

  // Orçamento: meses com movimentação, sem nenhuma categoria acima do limite.
  const semEstouro = entrada.orcamentos.length
    ? comDados.map((m) => {
        const gastos = gastosDoMes(entrada.transacoes, m.competencia);
        return entrada.orcamentos.every(
          (o) => (gastos.get(o.categoriaId) ?? 0) <= o.valor + 0.005,
        );
      })
    : [];

  // Contas fixas: considera até 24 meses fechados para trás.
  const atual = competenciaDe(entrada.hoje);
  const competencias = Array.from({ length: 24 }, (_, i) =>
    somarCompetencia(atual, i - 24),
  );
  const contasEmDia = mesesContasEmDia(entrada.recorrentes, competencias);

  const recorrentesAtivos = entrada.recorrentes.filter((r) => r.ativo);

  return {
    totalTransacoes: entrada.transacoes.length,
    totalCategorias: extras.totalCategorias,
    diasDeUso: primeiraData
      ? Math.max(0, diasEntre(primeiraData, entrada.hoje))
      : 0,
    orcamentos: entrada.orcamentos.length,
    contasFixas: recorrentesAtivos.filter(
      (r) => r.tipo === 'SAIDA' && r.parcelasTotal === null,
    ).length,
    temSalario: recorrentesAtivos.some((r) => r.ehSalario),
    parcelasQuitadas: entrada.recorrentes.filter(parcelamentoQuitado).length,
    caixinhas: entrada.caixinhas,
    guardado,
    rendimentoTotal: entrada.caixinhas.reduce(
      (t, c) => t + c.rendimentoTotal,
      0,
    ),
    objetivosDefinidos: objetivos.length,
    objetivosConcluidos: objetivos.filter((o) => o.status === 'CONCLUIDO')
      .length,
    mesesDeReserva: gastoMedio > 0 ? guardado / gastoMedio : 0,
    mesesBatidos: comDados.filter((m) => m.bateu).length,
    melhorSequencia: sequencias(meses.map((m) => m.bateu === true)).melhor,
    mesesNoAzul: comDados.filter((m) => m.entradas > 0 && m.economia > 0)
      .length,
    maiorTaxa: comDados.reduce(
      (maior, m) => (m.taxa !== null && m.taxa > maior ? m.taxa : maior),
      0,
    ),
    meta,
    dobrouMeta:
      meta > 0 &&
      comDados.some((m) => m.taxa !== null && m.taxa >= meta * 2 - 1e-9),
    mesesSemEstouro: semEstouro.filter(Boolean).length,
    melhorSequenciaSemEstouro: sequencias(semEstouro).melhor,
    mesesContasEmDia: contasEmDia.filter(Boolean).length,
    melhorSequenciaContasEmDia: sequencias(contasEmDia).melhor,
  };
}

export function avaliarConquistas(ctx: ContextoConquistas): Conquista[] {
  return CONQUISTAS.map((d) => {
    const atual = Math.max(0, d.medir(ctx));
    return {
      codigo: d.codigo,
      titulo: d.titulo,
      descricao: d.descricao,
      icone: d.icone,
      categoria: d.categoria,
      nivel: d.nivel,
      formato: d.formato,
      atual: Math.round(atual * 100) / 100,
      alvo: d.alvo,
      progresso: Math.min(1, atual / d.alvo),
      desbloqueada: atual >= d.alvo - 1e-9,
    };
  });
}
