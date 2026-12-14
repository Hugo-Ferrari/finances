/**
 * Metas, sequência e avisos (funções puras, sem banco).
 *
 * - Meta do mês: guardar `metaPercentual`% do que entra. "Guardado" é o que
 *   sobra (entradas - saídas), a mesma conta do card de economia do dashboard.
 *   Depósitos em caixinhas não são despesa, então contam como guardados.
 * - O mês atual é avaliado pela PROJEÇÃO: o que já sobrou, mais as entradas
 *   fixas ainda pendentes (ex.: salário), menos as contas fixas pendentes.
 * - "Não bateu" só existe para meses fechados.
 * - Sequência: meses fechados seguidos batendo a meta, até o mês passado.
 *
 * Datas no formato AAAA-MM-DD; competência = AAAA-MM.
 */

import {
  competenciaDe,
  diasEntre,
  ocorrenciasEntre,
  RecorrenteCalc,
  somarCompetencia,
} from 'src/planejamento/calendario';

export interface TransacaoMeta {
  tipo: 'ENTRADA' | 'SAIDA';
  valor: number;
  data: string;
  categoriaId: number | null;
}

export interface OrcamentoMeta {
  categoriaId: number;
  nome: string;
  valor: number;
}

export interface CaixinhaMeta {
  id: number;
  nome: string;
  saldo: number;
  rendimentoTotal: number;
  criadaEm: string;
  valorMeta: number | null;
  dataAlvo: string | null;
  /** Depósitos - retiradas nos últimos 90 dias (ritmo de aportes). */
  aporteLiquido90d: number;
}

export interface EntradaMetas {
  hoje: string;
  metaPercentual: number;
  transacoes: TransacaoMeta[];
  orcamentos: OrcamentoMeta[];
  recorrentes: RecorrenteCalc[];
  caixinhas: CaixinhaMeta[];
  /** Depósitos - retiradas em caixinhas no mês atual (o que de fato foi guardado). */
  guardadoMes?: number;
}

export type StatusMes =
  'SEM_RENDA' | 'NO_RITMO' | 'PERTO' | 'EM_RISCO' | 'NEGATIVO';

export interface MesAtual {
  competencia: string;
  entradas: number;
  saidas: number;
  /** entradas - saídas até agora */
  economia: number;
  /** economia / entradas (null sem entradas) */
  taxa: number | null;
  entradasPendentes: number;
  saidasPendentes: number;
  /** Quanto deve sobrar no fim do mês (economia + pendentes) */
  projecao: number;
  /** Valor da meta sobre a renda esperada do mês */
  metaValor: number;
  /** Quanto falta para a meta (0 se já chega) */
  falta: number;
  /** Quanto ainda dá para gastar sem perder a meta (0 se não sobra) */
  folga: number;
  /** Guardado de fato no mês: depósitos - retiradas em caixinhas */
  guardado: number;
  /** guardado / metaValor, entre 0 e 1 (sobe a cada depósito) */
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
  /** null = sem movimentação no mês */
  bateu: boolean | null;
}

export interface Fechamento extends MesFechado {
  maiorEstouro: { nome: string; excesso: number } | null;
}

export interface Sequencia {
  atual: number;
  melhor: number;
  /** O mês atual está no ritmo (soma 1 à sequência se fechar assim). */
  mesAtualNoRitmo: boolean;
}

export type StatusObjetivo =
  'CONCLUIDO' | 'NO_RITMO' | 'ATRASADO' | 'VENCIDO' | 'SEM_PRAZO';

export interface Objetivo {
  caixinhaId: number;
  nome: string;
  saldo: number;
  valorMeta: number;
  dataAlvo: string | null;
  progresso: number;
  falta: number;
  mesesRestantes: number | null;
  /** Quanto guardar por mês para chegar no prazo */
  porMes: number | null;
  /** Aporte médio mensal recente */
  ritmoMensal: number;
  /** Mês previsto para concluir no ritmo atual (null = sem ritmo) */
  previsao: string | null;
  status: StatusObjetivo;
}

export type TipoAlerta = 'sucesso' | 'atencao' | 'perigo' | 'info';

export interface Alerta {
  id: string;
  tipo: TipoAlerta;
  titulo: string;
  texto: string;
  link?: string;
}

const centavos = (v: number) => Math.round(v * 100) / 100;
const moeda = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];
export function nomeDoMes(competencia: string): string {
  return MESES[Number(competencia.slice(5, 7)) - 1];
}

function ultimoDia(competencia: string): string {
  const [a, m] = competencia.split('-').map(Number);
  const d = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${competencia}-${String(d).padStart(2, '0')}`;
}

/** Entradas e saídas por competência. */
export function agruparPorMes(transacoes: TransacaoMeta[]) {
  const mapa = new Map<string, { entradas: number; saidas: number }>();
  for (const t of transacoes) {
    const c = competenciaDe(t.data);
    const m = mapa.get(c) ?? { entradas: 0, saidas: 0 };
    if (t.tipo === 'ENTRADA') m.entradas += t.valor;
    else m.saidas += t.valor;
    mapa.set(c, m);
  }
  return mapa;
}

/** Gasto por categoria numa competência. */
export function gastosDoMes(transacoes: TransacaoMeta[], competencia: string) {
  const mapa = new Map<number, number>();
  for (const t of transacoes) {
    if (t.tipo !== 'SAIDA' || t.categoriaId === null) continue;
    if (competenciaDe(t.data) !== competencia) continue;
    mapa.set(t.categoriaId, (mapa.get(t.categoriaId) ?? 0) + t.valor);
  }
  return mapa;
}

export function avaliarMesFechado(
  competencia: string,
  m: { entradas: number; saidas: number } | undefined,
  meta: number,
): MesFechado {
  const entradas = centavos(m?.entradas ?? 0);
  const saidas = centavos(m?.saidas ?? 0);
  const economia = centavos(entradas - saidas);
  const metaValor = centavos(entradas * meta);
  const semDados = entradas === 0 && saidas === 0;
  return {
    competencia,
    entradas,
    saidas,
    economia,
    taxa: entradas > 0 ? economia / entradas : null,
    metaValor,
    bateu: semDados ? null : entradas > 0 && economia >= metaValor - 0.005,
  };
}

/** Meses fechados desde o primeiro com movimentação até o mês passado. */
export function historico(entrada: EntradaMetas): MesFechado[] {
  const meta = entrada.metaPercentual / 100;
  const porMes = agruparPorMes(entrada.transacoes);
  const atual = competenciaDe(entrada.hoje);
  const primeiros = [...porMes.keys()].filter((c) => c < atual).sort();
  if (!primeiros.length) return [];
  const lista: MesFechado[] = [];
  for (let c = primeiros[0]; c < atual; c = somarCompetencia(c, 1)) {
    lista.push(avaliarMesFechado(c, porMes.get(c), meta));
  }
  return lista;
}

export function avaliarMesAtual(entrada: EntradaMetas): MesAtual {
  const { hoje } = entrada;
  const competencia = competenciaDe(hoje);
  const meta = entrada.metaPercentual / 100;
  const m = agruparPorMes(entrada.transacoes).get(competencia);
  const entradas = centavos(m?.entradas ?? 0);
  const saidas = centavos(m?.saidas ?? 0);
  const economia = centavos(entradas - saidas);

  let entradasPendentes = 0;
  let saidasPendentes = 0;
  for (const r of entrada.recorrentes) {
    for (const o of ocorrenciasEntre(
      r,
      `${competencia}-01`,
      ultimoDia(competencia),
    )) {
      if (o.status !== 'PENDENTE') continue;
      if (o.tipo === 'ENTRADA') entradasPendentes += o.valor;
      else saidasPendentes += o.valor;
    }
  }
  entradasPendentes = centavos(entradasPendentes);
  saidasPendentes = centavos(saidasPendentes);

  const rendaEsperada = entradas + entradasPendentes;
  const projecao = centavos(economia + entradasPendentes - saidasPendentes);
  const metaValor = centavos(rendaEsperada * meta);
  const falta = centavos(Math.max(0, metaValor - projecao));
  const folga = centavos(Math.max(0, projecao - metaValor));
  // A barra mostra o que já foi guardado (sobe a cada depósito na caixinha);
  // a projeção continua decidindo o status (se a meta corre risco).
  const guardado = centavos(entrada.guardadoMes ?? 0);
  const progresso =
    metaValor > 0
      ? Math.max(0, Math.min(1, guardado / metaValor))
      : guardado > 0
        ? 1
        : 0;

  let status: StatusMes;
  if (rendaEsperada === 0) status = saidas > 0 ? 'NEGATIVO' : 'SEM_RENDA';
  else if (projecao < 0) status = 'NEGATIVO';
  else if (projecao >= metaValor - 0.005) status = 'NO_RITMO';
  else if (projecao >= metaValor * 0.7) status = 'PERTO';
  else status = 'EM_RISCO';

  return {
    competencia,
    entradas,
    saidas,
    economia,
    taxa: entradas > 0 ? economia / entradas : null,
    entradasPendentes,
    saidasPendentes,
    projecao,
    metaValor,
    falta,
    folga,
    guardado,
    progresso,
    aguardandoRenda: entradas === 0 && entradasPendentes > 0,
    diasRestantes: diasEntre(hoje, ultimoDia(competencia)) + 1,
    status,
  };
}

/** Maior sequência de `true` e a sequência que termina no último item. */
export function sequencias(valores: boolean[]): {
  atual: number;
  melhor: number;
} {
  let corrida = 0;
  let melhor = 0;
  for (const v of valores) {
    corrida = v ? corrida + 1 : 0;
    melhor = Math.max(melhor, corrida);
  }
  return { atual: corrida, melhor };
}

export function calcularSequencia(
  meses: MesFechado[],
  mesAtual: MesAtual,
): Sequencia {
  const { atual, melhor } = sequencias(meses.map((m) => m.bateu === true));
  return { atual, melhor, mesAtualNoRitmo: mesAtual.status === 'NO_RITMO' };
}

/** Categoria que mais passou do orçamento numa competência. */
export function maiorEstouro(
  entrada: EntradaMetas,
  competencia: string,
): { nome: string; excesso: number } | null {
  const gastos = gastosDoMes(entrada.transacoes, competencia);
  let pior: { nome: string; excesso: number } | null = null;
  for (const o of entrada.orcamentos) {
    const excesso = centavos((gastos.get(o.categoriaId) ?? 0) - o.valor);
    if (excesso > 0 && (!pior || excesso > pior.excesso))
      pior = { nome: o.nome, excesso };
  }
  return pior;
}

export function avaliarObjetivos(entrada: EntradaMetas): Objetivo[] {
  const { hoje } = entrada;
  return entrada.caixinhas
    .filter((c) => c.valorMeta !== null && c.valorMeta > 0)
    .map((c) => {
      const valorMeta = c.valorMeta as number;
      const falta = centavos(Math.max(0, valorMeta - c.saldo));
      const progresso = Math.max(0, Math.min(1, c.saldo / valorMeta));
      // Ritmo: aportes dos últimos 90 dias (ou desde a criação, se mais nova).
      const mesesDeHistorico = Math.min(
        3,
        Math.max(1, diasEntre(c.criadaEm, hoje) / 30),
      );
      const ritmoMensal = centavos(
        Math.max(0, c.aporteLiquido90d) / mesesDeHistorico,
      );
      const mesesParaConcluir =
        falta === 0
          ? 0
          : ritmoMensal > 0
            ? Math.ceil(falta / ritmoMensal)
            : null;
      const previsao =
        mesesParaConcluir === null
          ? null
          : somarCompetencia(competenciaDe(hoje), mesesParaConcluir);

      let mesesRestantes: number | null = null;
      let porMes: number | null = null;
      let status: StatusObjetivo;
      if (falta === 0) status = 'CONCLUIDO';
      else if (!c.dataAlvo) status = 'SEM_PRAZO';
      else if (c.dataAlvo < hoje) status = 'VENCIDO';
      else {
        mesesRestantes = Math.max(
          1,
          Math.ceil(diasEntre(hoje, c.dataAlvo) / 30.44),
        );
        porMes = centavos(falta / mesesRestantes);
        status =
          mesesParaConcluir !== null && mesesParaConcluir <= mesesRestantes
            ? 'NO_RITMO'
            : 'ATRASADO';
      }
      return {
        caixinhaId: c.id,
        nome: c.nome,
        saldo: c.saldo,
        valorMeta,
        dataAlvo: c.dataAlvo,
        progresso,
        falta,
        mesesRestantes,
        porMes,
        ritmoMensal,
        previsao,
        status,
      };
    });
}

/** Avisos do momento, do mais importante para o menos. */
export function gerarAlertas(
  entrada: EntradaMetas,
  mes: MesAtual,
  fechamento: Fechamento | null,
  objetivos: Objetivo[],
): Alerta[] {
  const alertas: Alerta[] = [];
  const pct = `${entrada.metaPercentual.toLocaleString('pt-BR')}%`;
  const dia = Number(entrada.hoje.slice(8, 10));

  // Fechamento do mês passado: só nos primeiros dias do mês.
  if (fechamento && fechamento.bateu !== null && dia <= 7) {
    const nome = nomeDoMes(fechamento.competencia);
    if (fechamento.bateu) {
      alertas.push({
        id: `fechamento-${fechamento.competencia}`,
        tipo: 'sucesso',
        titulo: `Meta de ${nome} batida!`,
        texto: `Você guardou ${moeda(fechamento.economia)}${fechamento.taxa !== null ? ` (${Math.round(fechamento.taxa * 100)}% da renda)` : ''}. Continue assim este mês.`,
        link: '/metas',
      });
    } else {
      const motivo = fechamento.maiorEstouro
        ? ` ${fechamento.maiorEstouro.nome} passou ${moeda(fechamento.maiorEstouro.excesso)} do orçamento.`
        : '';
      alertas.push({
        id: `fechamento-${fechamento.competencia}`,
        tipo: 'atencao',
        titulo: `A meta de ${nome} não foi batida`,
        texto:
          fechamento.economia < 0
            ? `Você gastou ${moeda(-fechamento.economia)} a mais do que recebeu.${motivo} Um mês novo começou: dá para recuperar.`
            : `Você guardou ${moeda(fechamento.economia)} de ${moeda(fechamento.metaValor)}.${motivo} Um mês novo começou: dá para recuperar.`,
        link: '/metas',
      });
    }
  }

  // Meta do mês atual.
  if (mes.status === 'NEGATIVO') {
    alertas.push({
      id: `mes-negativo-${mes.competencia}`,
      tipo: 'perigo',
      titulo: 'Gastos acima do que entra',
      texto:
        mes.projecao < 0
          ? `Do jeito que está, o mês fecha ${moeda(-mes.projecao)} no vermelho. Reveja as maiores despesas.`
          : 'Você já gastou mais do que recebeu este mês. Reveja as maiores despesas.',
      link: '/transacoes',
    });
  } else if (mes.status === 'EM_RISCO') {
    alertas.push({
      id: `mes-risco-${mes.competencia}`,
      tipo: 'perigo',
      titulo: 'Meta do mês em risco',
      texto: `Pela projeção, faltam ${moeda(mes.falta)} para guardar ${pct} da renda. Segurar os gastos nos próximos ${mes.diasRestantes} dias ajuda.`,
      link: '/metas',
    });
  } else if (mes.status === 'PERTO') {
    alertas.push({
      id: `mes-perto-${mes.competencia}`,
      tipo: 'atencao',
      titulo: 'Quase lá!',
      texto: `Faltam ${moeda(mes.falta)} para bater a meta de ${pct} este mês.`,
      link: '/metas',
    });
  } else if (mes.status === 'NO_RITMO' && mes.metaValor > 0) {
    alertas.push({
      id: `mes-ritmo-${mes.competencia}`,
      tipo: 'sucesso',
      titulo: 'Meta do mês no caminho',
      texto:
        mes.folga > 0
          ? `Você ainda pode gastar ${moeda(mes.folga)} e manter a meta de ${pct}.`
          : `Você está exatamente na meta de ${pct}. Evite gastos extras.`,
      link: '/metas',
    });
  }

  // Orçamentos do mês.
  const gastos = gastosDoMes(entrada.transacoes, mes.competencia);
  const orcamentos = entrada.orcamentos
    .map((o) => ({ ...o, gasto: gastos.get(o.categoriaId) ?? 0 }))
    .filter((o) => o.valor > 0 && o.gasto >= o.valor * 0.8)
    .sort((a, b) => b.gasto / b.valor - a.gasto / a.valor);
  for (const o of orcamentos) {
    const estourou = o.gasto > o.valor;
    alertas.push({
      id: `orcamento-${o.categoriaId}-${mes.competencia}-${estourou ? 'estouro' : '80'}`,
      tipo: estourou ? 'perigo' : 'atencao',
      titulo: estourou
        ? `Orçamento de ${o.nome} estourado`
        : `${o.nome}: ${Math.round((o.gasto / o.valor) * 100)}% do orçamento`,
      texto: estourou
        ? `Passou ${moeda(o.gasto - o.valor)} do limite de ${moeda(o.valor)}.`
        : `Restam ${moeda(o.valor - o.gasto)} de ${moeda(o.valor)} para o resto do mês.`,
      link: '/categorias',
    });
  }

  // Objetivos das caixinhas.
  for (const o of objetivos) {
    const link = `/caixinhas/${o.caixinhaId}`;
    if (o.status === 'VENCIDO') {
      alertas.push({
        id: `objetivo-vencido-${o.caixinhaId}`,
        tipo: 'atencao',
        titulo: `Prazo de "${o.nome}" passou`,
        texto: `Faltaram ${moeda(o.falta)}. Que tal definir um novo prazo?`,
        link,
      });
    } else if (o.status === 'ATRASADO') {
      alertas.push({
        id: `objetivo-atrasado-${o.caixinhaId}-${mes.competencia}`,
        tipo: 'atencao',
        titulo: `"${o.nome}" está atrasado`,
        texto: `Para chegar no prazo, guarde ${moeda(o.porMes ?? 0)} por mês${o.ritmoMensal > 0 ? ` (hoje você guarda ${moeda(o.ritmoMensal)})` : ''}.`,
        link,
      });
    } else if (o.status === 'CONCLUIDO') {
      alertas.push({
        id: `objetivo-concluido-${o.caixinhaId}`,
        tipo: 'sucesso',
        titulo: `Objetivo "${o.nome}" concluído!`,
        texto: `Você juntou ${moeda(o.saldo)}. Hora de comemorar ou de criar um novo objetivo.`,
        link,
      });
    }
  }

  const ordem: Record<TipoAlerta, number> = {
    perigo: 0,
    atencao: 1,
    sucesso: 2,
    info: 3,
  };
  return alertas.sort((a, b) => ordem[a.tipo] - ordem[b.tipo]);
}
