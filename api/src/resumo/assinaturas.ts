import {
  competenciaDe,
  mesesEntre,
  somarCompetencia,
} from '../planejamento/calendario';
import { palavrasChave } from '../comprovante/categoria-historico';
import { centavos } from './resumo-mes';

/** Caçador de assinaturas e previsão do ano (funções puras, sem banco). */
export interface Gasto {
  descricao: string | null;
  valor: number;
  /** AAAA-MM-DD */
  data: string;
}

export interface AssinaturaEncontrada {
  chave: string;
  nome: string;
  /** Última cobrança: é o que será cobrado se nada mudar. */
  valorMensal: number;
  valorAnual: number;
  ultimaCobranca: string;
  /** Quanto subiu desde a primeira cobrança encontrada (0 se não subiu). */
  aumento: number;
  meses: number;
}

const MESES_SEGUIDOS = 3;
const VARIACAO_DE_VALOR = 0.15;
const VARIACAO_DE_DIA = 7;

const PARCELA = /\(\d+\/\d+\)|\bparcela\b|\b\d{1,2}\/\d{1,2}\s*$/i;

export function chaveDoGasto(descricao: string): string {
  return [...palavrasChave(descricao)].sort().join(' ').slice(0, 100);
}

/** Distância entre dias do mês, dando a volta (30 e 2 estão perto). */
function distanciaDeDias(a: string, b: string): number {
  const d = Math.abs(Number(a.slice(8, 10)) - Number(b.slice(8, 10)));
  return Math.min(d, 30 - Math.min(d, 30));
}

/**
 * Cobranças com o mesmo nome e valor parecido, uma vez por mês, por 3 meses
 * seguidos, e que ainda estão ativas. Várias compras no mesmo mês (padaria,
 * mercado) não são assinatura, e compra parcelada tem fim.
 */
export function encontrarAssinaturas(
  gastos: Gasto[],
  hoje: string,
): AssinaturaEncontrada[] {
  const grupos = new Map<string, (Gasto & { descricao: string })[]>();
  for (const g of gastos) {
    if (!g.descricao || PARCELA.test(g.descricao) || g.data > hoje) continue;
    const chave = chaveDoGasto(g.descricao);
    if (!chave) continue;
    const grupo = grupos.get(chave) ?? [];
    grupo.push({ ...g, descricao: g.descricao });
    grupos.set(chave, grupo);
  }

  const encontradas: AssinaturaEncontrada[] = [];
  for (const [chave, grupo] of grupos) {
    grupo.sort((a, b) => a.data.localeCompare(b.data));
    const ultima = grupo[grupo.length - 1];
    if (mesesEntre(competenciaDe(ultima.data), competenciaDe(hoje)) > 1)
      continue;

    // Anda para trás a partir da última cobrança enquanto o padrão se mantém.
    const sequencia = [ultima];
    for (let i = grupo.length - 2; i >= 0; i--) {
      const seguinte = sequencia[0];
      const g = grupo[i];
      const distancia = mesesEntre(
        competenciaDe(g.data),
        competenciaDe(seguinte.data),
      );
      const parecido =
        distancia === 1 &&
        Math.abs(g.valor - seguinte.valor) <=
          VARIACAO_DE_VALOR * Math.max(g.valor, seguinte.valor) &&
        distanciaDeDias(g.data, seguinte.data) <= VARIACAO_DE_DIA;
      if (!parecido) break;
      sequencia.unshift(g);
    }
    if (sequencia.length < MESES_SEGUIDOS) continue;

    encontradas.push({
      chave,
      nome: ultima.descricao,
      valorMensal: ultima.valor,
      valorAnual: centavos(ultima.valor * 12),
      ultimaCobranca: ultima.data,
      aumento: centavos(Math.max(0, ultima.valor - sequencia[0].valor)),
      meses: sequencia.length,
    });
  }
  return encontradas.sort((a, b) => b.valorMensal - a.valorMensal);
}

/** Quanto se deixa de gastar até dezembro cancelando a assinatura hoje. */
export function economiaAteDezembro(
  a: Pick<AssinaturaEncontrada, 'valorMensal' | 'ultimaCobranca'>,
  hoje: string,
): number {
  const mesesDepois = 12 - Number(hoje.slice(5, 7));
  const cobradaNesteMes =
    competenciaDe(a.ultimaCobranca) === competenciaDe(hoje);
  return centavos(a.valorMensal * (mesesDepois + (cobradaNesteMes ? 0 : 1)));
}

const MESES_DA_MEDIA = 3;

/**
 * "Se continuar assim": o que já foi gasto no ano + a média dos últimos meses
 * completos para o que falta. Null enquanto não há um mês completo de uso.
 */
export function preverAno(gastos: Gasto[], hoje: string) {
  const atual = competenciaDe(hoje);
  const ano = hoje.slice(0, 4);
  const passados = gastos.filter((g) => g.data <= hoje);
  const porMes = new Map<string, number>();
  for (const g of passados) {
    const mes = competenciaDe(g.data);
    porMes.set(mes, (porMes.get(mes) ?? 0) + g.valor);
  }
  const primeiro = [...porMes.keys()].sort()[0];
  if (!primeiro || primeiro >= atual) return null;

  let base = Array.from({ length: MESES_DA_MEDIA }, (_, i) =>
    somarCompetencia(atual, -(i + 1)),
  ).filter((m) => m >= primeiro);
  // O mês em que a pessoa começou a usar costuma estar incompleto.
  if (base.length > 1) base = base.filter((m) => m !== primeiro);
  const mediaMensal =
    base.reduce((s, m) => s + (porMes.get(m) ?? 0), 0) / base.length;

  const gastoNoAno = passados
    .filter((g) => g.data.startsWith(ano))
    .reduce((s, g) => s + g.valor, 0);
  const faltaNesteMes = Math.max(0, mediaMensal - (porMes.get(atual) ?? 0));
  const mesesRestantes = 12 - Number(hoje.slice(5, 7));

  return {
    ano: Number(ano),
    gastoAteAgora: centavos(gastoNoAno),
    mediaMensal: centavos(mediaMensal),
    mesesUsadosNaMedia: base.length,
    mesesRestantes,
    totalPrevisto: centavos(
      gastoNoAno + faltaNesteMes + mediaMensal * mesesRestantes,
    ),
    proximos12Meses: centavos(mediaMensal * 12),
  };
}
