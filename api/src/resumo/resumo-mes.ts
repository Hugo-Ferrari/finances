import {
  competenciaDe,
  somarCompetencia,
  ultimoDiaDoMes,
} from '../planejamento/calendario';

/** Fechamento de um mês (funções puras, sem banco). */
export interface LancamentoResumo {
  tipo: 'ENTRADA' | 'SAIDA';
  valor: number;
  /** AAAA-MM-DD */
  data: string;
  categoriaId: number | null;
  categoria: string | null;
}

export const centavos = (v: number) => Math.round(v * 100) / 100;

const somar = (lista: LancamentoResumo[], tipo: 'ENTRADA' | 'SAIDA') =>
  centavos(
    lista.filter((t) => t.tipo === tipo).reduce((s, t) => s + t.valor, 0),
  );

function totais(lista: LancamentoResumo[]) {
  const entradas = somar(lista, 'ENTRADA');
  const saidas = somar(lista, 'SAIDA');
  return { entradas, saidas, sobrou: centavos(entradas - saidas) };
}

/**
 * Resumo de `mes` (AAAA-MM) com a comparação com o mês anterior. No mês em
 * andamento, compara só até o mesmo dia: metade de um mês contra um mês
 * inteiro sempre pareceria economia.
 */
export function resumirMes(
  mes: string,
  hoje: string,
  lancamentos: LancamentoResumo[],
  guardado: number,
  metaPercentual: number,
) {
  const anterior = somarCompetencia(mes, -1);
  const emAndamento = mes === competenciaDe(hoje);
  const [ano, numero] = mes.split('-').map(Number);
  const ultimoDia = ultimoDiaDoMes(ano, numero);
  const diaDeCorte = emAndamento ? Number(hoje.slice(8, 10)) : 31;
  // No último dia o mês está completo: compara com o anterior inteiro.
  const ateODia = emAndamento && diaDeCorte < ultimoDia ? diaDeCorte : null;

  const doMes = lancamentos.filter((t) => competenciaDe(t.data) === mes);
  const doAnterior = lancamentos.filter(
    (t) =>
      competenciaDe(t.data) === anterior &&
      (ateODia === null || Number(t.data.slice(8, 10)) <= ateODia),
  );
  // Gastos lançados para os próximos dias não entram na comparação parcial.
  const doMesComparavel = doMes.filter(
    (t) => ateODia === null || Number(t.data.slice(8, 10)) <= ateODia,
  );

  const categorias = new Map<
    number | null,
    { nome: string; valor: number; comparavel: number; anterior: number }
  >();
  const daCategoria = (t: LancamentoResumo) => {
    let c = categorias.get(t.categoriaId);
    if (!c) {
      c = {
        nome: t.categoria ?? 'Sem categoria',
        valor: 0,
        comparavel: 0,
        anterior: 0,
      };
      categorias.set(t.categoriaId, c);
    }
    return c;
  };
  const saida = (t: LancamentoResumo) => t.tipo === 'SAIDA';
  doMes.filter(saida).forEach((t) => (daCategoria(t).valor += t.valor));
  doMesComparavel
    .filter(saida)
    .forEach((t) => (daCategoria(t).comparavel += t.valor));
  doAnterior.filter(saida).forEach((t) => (daCategoria(t).anterior += t.valor));

  const atual = totais(doMes);
  const comparavel = totais(doMesComparavel);
  const antes = totais(doAnterior);
  const lista = [...categorias].map(([categoriaId, c]) => ({
    categoriaId,
    nome: c.nome,
    valor: centavos(c.valor),
    anterior: centavos(c.anterior),
    diferenca: centavos(c.comparavel - c.anterior),
    percentual: atual.saidas > 0 ? c.valor / atual.saidas : 0,
  }));
  const maiorAlta = doAnterior.length
    ? (lista
        .filter((c) => c.diferenca > 0)
        .sort((a, b) => b.diferenca - a.diferenca)[0] ?? null)
    : null;

  return {
    mes,
    emAndamento,
    ...atual,
    guardado: centavos(guardado),
    metaValor: centavos((atual.entradas * metaPercentual) / 100),
    metaPercentual,
    lancamentos: doMes.length,
    /** null quando não há nada no mês anterior para comparar. */
    comparacao: doAnterior.length
      ? {
          mes: anterior,
          ateODia,
          ...antes,
          diferencaEntradas: centavos(comparavel.entradas - antes.entradas),
          diferencaSaidas: centavos(comparavel.saidas - antes.saidas),
        }
      : null,
    categorias: lista
      .filter((c) => c.valor > 0)
      .sort((a, b) => b.valor - a.valor),
    maiorAlta,
  };
}
