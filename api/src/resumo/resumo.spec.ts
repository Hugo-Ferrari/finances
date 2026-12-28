import {
  economiaAteDezembro,
  encontrarAssinaturas,
  Gasto,
  preverAno,
} from './assinaturas';
import { LancamentoResumo, resumirMes } from './resumo-mes';

const saida = (
  data: string,
  valor: number,
  categoriaId: number | null = 1,
): LancamentoResumo => ({
  tipo: 'SAIDA',
  data,
  valor,
  categoriaId,
  categoria: categoriaId === null ? null : `Categoria ${categoriaId}`,
});
const entrada = (data: string, valor: number): LancamentoResumo => ({
  ...saida(data, valor, null),
  tipo: 'ENTRADA',
});

describe('resumo do mês', () => {
  it('mês fechado: totais, categorias e comparação com o mês anterior inteiro', () => {
    const r = resumirMes(
      '2026-11',
      '2026-12-05',
      [
        entrada('2026-10-05', 2000),
        saida('2026-10-31', 100, 1),
        entrada('2026-11-05', 2100),
        saida('2026-11-10', 0.1, 1),
        saida('2026-11-30', 150.2, 1),
        saida('2026-11-11', 300, 2),
        saida('2026-11-12', 50, null),
      ],
      200,
      20,
    );
    expect(r).toMatchObject({
      emAndamento: false,
      entradas: 2100,
      saidas: 500.3,
      sobrou: 1599.7,
      guardado: 200,
      metaValor: 420,
      comparacao: {
        mes: '2026-10',
        ateODia: null,
        diferencaEntradas: 100,
        diferencaSaidas: 400.3,
      },
      maiorAlta: { categoriaId: 2, diferenca: 300 },
    });
    expect(r.categorias.map((c) => [c.nome, c.valor])).toEqual([
      ['Categoria 2', 300],
      ['Categoria 1', 150.3],
      ['Sem categoria', 50],
    ]);
  });

  it('mês em andamento: compara só até o mesmo dia', () => {
    const r = resumirMes(
      '2026-12',
      '2026-12-10',
      [
        saida('2026-11-05', 100),
        saida('2026-11-25', 900),
        saida('2026-12-08', 120),
        saida('2026-12-20', 70), // já lançado para a frente
      ],
      0,
      20,
    );
    expect(r.saidas).toBe(190);
    expect(r.comparacao).toMatchObject({
      ateODia: 10,
      saidas: 100,
      diferencaSaidas: 20,
    });
  });

  it('sem mês anterior não inventa comparação', () => {
    const r = resumirMes('2026-01', '2026-01-31', [], 0, 20);
    expect(r).toMatchObject({
      comparacao: null,
      maiorAlta: null,
      categorias: [],
    });
  });
});

const gasto = (data: string, valor: number, descricao = 'Netflix'): Gasto => ({
  data,
  valor,
  descricao,
});

describe('caçador de assinaturas', () => {
  const HOJE = '2026-12-10';

  it('encontra a cobrança mensal, mesmo com aumento e nome um pouco diferente', () => {
    const r = encontrarAssinaturas(
      [
        gasto('2026-09-30', 39.9, 'NETFLIX.COM'),
        gasto('2026-10-30', 39.9),
        gasto('2026-12-01', 44.9),
        gasto('2026-11-30', 39.9, 'Compra em Netflix'),
      ].filter((g) => g.data !== '2026-12-01'),
      HOJE,
    );
    expect(r).toMatchObject([
      { chave: 'netflix', valorMensal: 39.9, valorAnual: 478.8, meses: 3 },
    ]);
    const comAumento = encontrarAssinaturas(
      [
        gasto('2026-10-05', 39.9),
        gasto('2026-11-05', 39.9),
        gasto('2026-12-05', 44.9),
      ],
      HOJE,
    );
    expect(comAumento[0]).toMatchObject({ valorMensal: 44.9, aumento: 5 });
  });

  it.each([
    ['só 2 meses', [gasto('2026-11-05', 39.9), gasto('2026-12-05', 39.9)]],
    [
      'já cancelada',
      [
        gasto('2026-07-05', 39.9),
        gasto('2026-08-05', 39.9),
        gasto('2026-09-05', 39.9),
      ],
    ],
    [
      'compras várias vezes no mês',
      ['10', '11', '12'].flatMap((m) =>
        ['03', '05', '08'].map((d) => gasto(`2026-${m}-${d}`, 20, 'Padaria')),
      ),
    ],
    [
      'valores muito diferentes',
      [
        gasto('2026-10-05', 50, 'Farmácia'),
        gasto('2026-11-05', 120, 'Farmácia'),
        gasto('2026-12-05', 80, 'Farmácia'),
      ],
    ],
    [
      'compra parcelada',
      ['10', '11', '12'].map((m, i) =>
        gasto(`2026-${m}-05`, 100, `Celular (${i + 1}/10)`),
      ),
    ],
    [
      'descrição genérica ou vazia',
      ['10', '11', '12'].flatMap((m) => [
        gasto(`2026-${m}-05`, 100, 'Pix enviado'),
        gasto(`2026-${m}-05`, 100, ''),
      ]),
    ],
  ])('não confunde: %s', (_, gastos) => {
    expect(encontrarAssinaturas(gastos, HOJE)).toEqual([]);
  });

  it('economia até dezembro conta o mês atual só se ainda não cobrou', () => {
    const a = { valorMensal: 10, ultimaCobranca: '2026-09-05' };
    expect(economiaAteDezembro(a, '2026-09-10')).toBe(30);
    expect(economiaAteDezembro(a, '2026-10-01')).toBe(30);
  });
});

describe('previsão do ano', () => {
  it('gasto até agora + média dos 3 últimos meses para o que falta', () => {
    const r = preverAno(
      [
        gasto('2025-12-20', 999),
        gasto('2026-06-10', 100),
        gasto('2026-07-10', 200),
        gasto('2026-08-10', 300),
        gasto('2026-09-02', 50),
      ],
      '2026-09-10',
    );
    // No ano: 650. Média: 200. Falta 150 em setembro + 3 meses de 200.
    expect(r).toMatchObject({
      gastoAteAgora: 650,
      mediaMensal: 200,
      mesesRestantes: 3,
      totalPrevisto: 1400,
      proximos12Meses: 2400,
    });
  });

  it('mês que já passou da média não vira gasto negativo', () => {
    const r = preverAno(
      [gasto('2026-11-10', 100), gasto('2026-12-02', 500)],
      '2026-12-10',
    );
    expect(r).toMatchObject({ totalPrevisto: 600, mesesRestantes: 0 });
  });

  it('ignora o primeiro mês de uso (incompleto) quando há outros', () => {
    const r = preverAno(
      [
        gasto('2026-10-31', 5),
        gasto('2026-11-10', 200),
        gasto('2026-12-01', 1),
      ],
      '2026-12-10',
    );
    expect(r).toMatchObject({ mediaMensal: 200, mesesUsadosNaMedia: 1 });
  });

  it('sem um mês completo de uso, não prevê', () => {
    expect(preverAno([], '2026-12-10')).toBeNull();
    expect(preverAno([gasto('2026-12-01', 5)], '2026-12-10')).toBeNull();
  });
});
