import {
  competenciaDe,
  pendentesAte,
  RecorrenteCalc,
  somarCompetencia,
  somarDias,
} from '../planejamento/calendario';

/** Avisos do dia (função pura, sem banco). */
export interface Aviso {
  /** Identifica o aviso: o mesmo nunca é enviado duas vezes. */
  chave: string;
  tipo: 'conta' | 'limite' | 'resumo';
  titulo: string;
  texto: string;
  href: string;
}

export interface EntradaAvisos {
  hoje: string;
  recorrentes: RecorrenteCalc[];
  orcamentos: {
    categoriaId: number;
    nome: string;
    limite: number;
    gasto: number;
  }[];
  /** O mês passado teve algum lançamento? */
  teveMesAnterior: boolean;
}

const LIMITE_ATENCAO = 0.8;
/** Até que dia do mês o resumo do mês anterior é novidade. */
const DIAS_DO_RESUMO = 7;

const reais = (v: number) =>
  v
    .toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
    .replace(/\u00a0/g, ' ');

const nomeDoMes = (mes: string) =>
  new Date(`${mes}-15T12:00:00Z`).toLocaleDateString('pt-BR', {
    month: 'long',
    timeZone: 'UTC',
  });

export function calcularAvisos(e: EntradaAvisos): Aviso[] {
  const avisos: Aviso[] = [];
  const amanha = somarDias(e.hoje, 1);
  const mes = competenciaDe(e.hoje);

  for (const r of e.recorrentes.filter((r) => r.tipo === 'SAIDA')) {
    for (const o of pendentesAte(r, amanha)) {
      const atrasada = o.data < e.hoje;
      const quando = atrasada
        ? 'está atrasada'
        : o.data === e.hoje
          ? 'vence hoje'
          : 'vence amanhã';
      avisos.push({
        chave: `conta:${r.id}:${o.competencia}:${atrasada ? 'atrasada' : 'vence'}`,
        tipo: 'conta',
        titulo: `${r.descricao} ${quando}`,
        texto: `${reais(o.valor)}. Já pagou? Marque como paga no planejamento.`,
        href: '/planejamento',
      });
    }
  }

  for (const o of e.orcamentos) {
    if (o.limite <= 0 || o.gasto < o.limite * LIMITE_ATENCAO) continue;
    const passou = o.gasto > o.limite;
    avisos.push({
      chave: `limite:${o.categoriaId}:${mes}:${passou ? 'passou' : 'atencao'}`,
      tipo: 'limite',
      titulo: passou
        ? `Limite de ${o.nome} ultrapassado`
        : `${o.nome} já usou ${Math.floor((o.gasto / o.limite) * 100)}% do limite`,
      texto: `${reais(o.gasto)} de ${reais(o.limite)} neste mês.`,
      href: '/categorias',
    });
  }

  if (e.teveMesAnterior && Number(e.hoje.slice(8, 10)) <= DIAS_DO_RESUMO) {
    const anterior = somarCompetencia(mes, -1);
    avisos.push({
      chave: `resumo:${anterior}`,
      tipo: 'resumo',
      titulo: `Seu resumo de ${nomeDoMes(anterior)} está pronto`,
      texto: 'Veja quanto entrou, quanto saiu e o que mais pesou.',
      href: `/resumo?mes=${anterior}`,
    });
  }
  return avisos;
}

/** Uma mensagem por dia: vários avisos viram um só, para não incomodar. */
export function montarMensagem(avisos: Aviso[]) {
  if (avisos.length === 1) {
    const [{ titulo, texto, href }] = avisos;
    return { titulo, texto, href };
  }
  return {
    titulo: `Você tem ${avisos.length} avisos`,
    texto: avisos
      .slice(0, 3)
      .map((a) => a.titulo)
      .join(' • '),
    href: '/avisos',
  };
}
