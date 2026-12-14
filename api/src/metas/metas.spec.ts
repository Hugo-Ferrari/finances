import { RecorrenteCalc } from 'src/planejamento/calendario';
import {
  avaliarMesAtual,
  avaliarObjetivos,
  calcularSequencia,
  EntradaMetas,
  gerarAlertas,
  historico,
  sequencias,
  TransacaoMeta,
} from './metas';
import {
  avaliarConquistas,
  montarContexto,
  parcelamentoQuitado,
} from './conquistas';

const t = (
  data: string,
  tipo: 'ENTRADA' | 'SAIDA',
  valor: number,
  categoriaId: number | null = null,
): TransacaoMeta => ({ data, tipo, valor, categoriaId });

function entrada(parcial: Partial<EntradaMetas>): EntradaMetas {
  return {
    hoje: '2026-12-15',
    metaPercentual: 20,
    transacoes: [],
    orcamentos: [],
    recorrentes: [],
    caixinhas: [],
    ...parcial,
  };
}

function rec(parcial: Partial<RecorrenteCalc>): RecorrenteCalc {
  return {
    id: 1,
    descricao: 'Conta',
    valor: 100,
    tipo: 'SAIDA',
    inicio: '2026-01-10',
    parcelasTotal: null,
    parcelaInicial: 1,
    ehSalario: false,
    ativo: true,
    criadoEm: '2026-01-01',
    ocorrencias: [],
    ...parcial,
  };
}

describe('mês atual', () => {
  it('a barra da meta sobe com o que foi guardado nas caixinhas', () => {
    const transacoes = [t('2026-12-05', 'ENTRADA', 5000)];
    const antes = avaliarMesAtual(entrada({ transacoes }));
    expect(antes.guardado).toBe(0);
    expect(antes.progresso).toBe(0);

    const depois = avaliarMesAtual(entrada({ transacoes, guardadoMes: 500 }));
    expect(depois.metaValor).toBe(1000);
    expect(depois.guardado).toBe(500);
    expect(depois.progresso).toBeCloseTo(0.5);

    const batida = avaliarMesAtual(entrada({ transacoes, guardadoMes: 1500 }));
    expect(batida.progresso).toBe(1);
  });

  it('sem renda e sem gastos fica SEM_RENDA', () => {
    expect(avaliarMesAtual(entrada({})).status).toBe('SEM_RENDA');
  });

  it('no ritmo quando a projeção cobre a meta, e mostra a folga', () => {
    const m = avaliarMesAtual(
      entrada({
        transacoes: [
          t('2026-12-05', 'ENTRADA', 5000),
          t('2026-12-10', 'SAIDA', 2000),
        ],
      }),
    );
    expect(m.status).toBe('NO_RITMO');
    expect(m.metaValor).toBe(1000);
    expect(m.folga).toBe(2000);
  });

  it('desconta contas fixas pendentes da projeção', () => {
    const m = avaliarMesAtual(
      entrada({
        transacoes: [
          t('2026-12-05', 'ENTRADA', 5000),
          t('2026-12-10', 'SAIDA', 2000),
        ],
        recorrentes: [rec({ valor: 2300, inicio: '2026-01-20' })],
      }),
    );
    expect(m.saidasPendentes).toBe(2300);
    expect(m.projecao).toBe(700);
    expect(m.status).toBe('PERTO'); // 700 >= 70% de 1000
    expect(m.falta).toBe(300);
  });

  it('conta o salário pendente e marca que está aguardando a renda', () => {
    const m = avaliarMesAtual(
      entrada({
        transacoes: [t('2026-12-02', 'SAIDA', 3500)],
        recorrentes: [
          rec({
            tipo: 'ENTRADA',
            ehSalario: true,
            valor: 5000,
            inicio: '2026-01-20',
          }),
        ],
      }),
    );
    expect(m.aguardandoRenda).toBe(true);
    expect(m.projecao).toBe(1500);
    expect(m.status).toBe('NO_RITMO');
  });

  it('EM_RISCO abaixo de 70% e NEGATIVO quando fecha no vermelho', () => {
    const risco = avaliarMesAtual(
      entrada({
        transacoes: [
          t('2026-12-05', 'ENTRADA', 5000),
          t('2026-12-10', 'SAIDA', 4500),
        ],
      }),
    );
    expect(risco.status).toBe('EM_RISCO');
    const negativo = avaliarMesAtual(
      entrada({
        transacoes: [
          t('2026-12-05', 'ENTRADA', 1000),
          t('2026-12-10', 'SAIDA', 1500),
        ],
      }),
    );
    expect(negativo.status).toBe('NEGATIVO');
  });
});

describe('histórico e sequência', () => {
  const transacoes = [
    // set: bateu (30%)
    t('2026-09-05', 'ENTRADA', 1000),
    t('2026-09-06', 'SAIDA', 700),
    // out: não bateu (10%)
    t('2026-10-05', 'ENTRADA', 1000),
    t('2026-10-06', 'SAIDA', 900),
    // nov: bateu (50%)
    t('2026-11-05', 'ENTRADA', 1000),
    t('2026-11-06', 'SAIDA', 500),
  ];

  it('avalia só os meses fechados, desde o primeiro com movimentação', () => {
    const meses = historico(entrada({ transacoes }));
    expect(meses.map((m) => [m.competencia, m.bateu])).toEqual([
      ['2026-09', true],
      ['2026-10', false],
      ['2026-11', true],
    ]);
  });

  it('mês sem movimentação no meio quebra a sequência', () => {
    const meses = historico(
      entrada({
        transacoes: [
          t('2026-08-05', 'ENTRADA', 1000),
          t('2026-10-05', 'ENTRADA', 1000),
          t('2026-11-05', 'ENTRADA', 1000),
        ],
      }),
    );
    expect(meses.map((m) => m.bateu)).toEqual([true, null, true, true]);
    const s = calcularSequencia(meses, avaliarMesAtual(entrada({})));
    expect(s).toEqual({ atual: 2, melhor: 2, mesAtualNoRitmo: false });
  });

  it('sequencias conta a atual e a melhor', () => {
    expect(sequencias([true, true, true, false, true])).toEqual({
      atual: 1,
      melhor: 3,
    });
  });

  it('conquistas de meta usam o histórico', () => {
    const e = entrada({ transacoes });
    const meses = historico(e);
    const c = avaliarConquistas(
      montarContexto(e, meses, [], { totalCategorias: 0 }),
    );
    const por = (codigo: string) => c.find((x) => x.codigo === codigo)!;
    expect(por('meta-1').desbloqueada).toBe(true);
    expect(por('meta-dobrada').desbloqueada).toBe(true); // 50% >= 2 × 20%
    expect(por('metade-renda').desbloqueada).toBe(true);
    expect(por('sequencia-3').desbloqueada).toBe(false);
    expect(por('sequencia-3').atual).toBe(1);
    expect(por('primeiro-registro').desbloqueada).toBe(true);
  });
});

describe('objetivos', () => {
  const caixinha = {
    id: 7,
    nome: 'Viagem',
    rendimentoTotal: 0,
    criadaEm: '2026-01-01',
  };

  it('no ritmo quando os aportes recentes chegam no prazo', () => {
    const [o] = avaliarObjetivos(
      entrada({
        caixinhas: [
          {
            ...caixinha,
            saldo: 2000,
            valorMeta: 5000,
            dataAlvo: '2027-06-15',
            aporteLiquido90d: 1800, // 600/mês
          },
        ],
      }),
    );
    expect(o.status).toBe('NO_RITMO');
    expect(o.ritmoMensal).toBe(600);
    expect(o.mesesRestantes).toBe(6);
    expect(o.porMes).toBe(500);
    expect(o.previsao).toBe('2027-05');
  });

  it('atrasado, vencido e concluído', () => {
    const lista = avaliarObjetivos(
      entrada({
        caixinhas: [
          {
            ...caixinha,
            id: 1,
            saldo: 100,
            valorMeta: 5000,
            dataAlvo: '2027-02-01',
            aporteLiquido90d: 0,
          },
          {
            ...caixinha,
            id: 2,
            saldo: 100,
            valorMeta: 5000,
            dataAlvo: '2026-12-01',
            aporteLiquido90d: 0,
          },
          {
            ...caixinha,
            id: 3,
            saldo: 5000,
            valorMeta: 5000,
            dataAlvo: null,
            aporteLiquido90d: 0,
          },
          {
            ...caixinha,
            id: 4,
            saldo: 100,
            valorMeta: null,
            dataAlvo: null,
            aporteLiquido90d: 0,
          },
        ],
      }),
    );
    expect(lista.map((o) => o.status)).toEqual([
      'ATRASADO',
      'VENCIDO',
      'CONCLUIDO',
    ]);
  });
});

describe('alertas', () => {
  it('avisa orçamento perto do limite e estourado, mais graves primeiro', () => {
    const e = entrada({
      transacoes: [
        t('2026-12-05', 'ENTRADA', 5000),
        t('2026-12-06', 'SAIDA', 90, 1),
        t('2026-12-06', 'SAIDA', 300, 2),
      ],
      orcamentos: [
        { categoriaId: 1, nome: 'Lazer', valor: 100 },
        { categoriaId: 2, nome: 'Mercado', valor: 250 },
      ],
    });
    const alertas = gerarAlertas(e, avaliarMesAtual(e), null, []);
    const orcamento = alertas.filter((a) => a.id.startsWith('orcamento'));
    expect(orcamento.map((a) => [a.tipo, a.titulo])).toEqual([
      ['perigo', 'Orçamento de Mercado estourado'],
      ['atencao', 'Lazer: 90% do orçamento'],
    ]);
    expect(alertas[0].tipo).toBe('perigo');
  });

  it('mostra o fechamento do mês passado só nos primeiros dias', () => {
    const fechamento = {
      competencia: '2026-11',
      entradas: 1000,
      saidas: 950,
      economia: 50,
      taxa: 0.05,
      metaValor: 200,
      bateu: false,
      maiorEstouro: { nome: 'Delivery', excesso: 80 },
    };
    const cedo = entrada({ hoje: '2026-12-03' });
    const tarde = entrada({ hoje: '2026-12-20' });
    const a = gerarAlertas(cedo, avaliarMesAtual(cedo), fechamento, []);
    expect(a[0].titulo).toBe('A meta de novembro não foi batida');
    expect(a[0].texto).toContain('Delivery');
    expect(
      gerarAlertas(tarde, avaliarMesAtual(tarde), fechamento, []),
    ).toHaveLength(0);
  });
});

describe('parcelamento quitado', () => {
  it('só quando todas as parcelas foram resolvidas', () => {
    const base = rec({ inicio: '2026-01-10', parcelasTotal: 3 });
    expect(parcelamentoQuitado(base)).toBe(false);
    expect(
      parcelamentoQuitado({
        ...base,
        ocorrencias: [
          { competencia: '2026-01', paga: true },
          { competencia: '2026-02', paga: true },
          { competencia: '2026-03', paga: true },
        ],
      }),
    ).toBe(true);
  });
});
