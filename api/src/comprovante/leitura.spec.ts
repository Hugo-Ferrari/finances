import { identificarBanco } from './bancos';
import { compararLeituras, diasDoIdPix, lerComprovante } from './leitura';

const HOJE = '2026-12-01';
/** Junta as linhas como o texto sai do PDF ou do OCR. */
const ler = (linhas: string[], nomeUsuario?: string) =>
  lerComprovante(linhas.join('\n'), { hoje: HOJE, nomeUsuario });

describe('leitura de comprovante por regras', () => {
  it('Pix com rótulos em linhas separadas (Destino / Nome / Fulano)', () => {
    const linhas = [
      'Comprovante de transferência',
      '16 NOV 2026 - 10:32:15',
      'Valor',
      'R$ 150,00',
      'Tipo de transferência',
      'Pix',
      'Destino',
      'Nome',
      'João da Silva',
      'CPF',
      '•••.456.789-••',
      'Origem',
      'Nome',
      'Cliente Teste',
    ];
    // Sem saber quem é a pessoa, "comprovante de Pix" só sugere uma saída.
    expect(ler(linhas)).toEqual({
      valor: 150,
      data: '2026-11-16',
      tipoTransacao: 'SAIDA',
      descricao: 'Pix para João da Silva',
      conferir: ['tipoTransacao'],
      avisos: [],
    });
    expect(ler(linhas, 'Cliente Teste').conferir).toEqual([]);
  });

  it('o nome do cadastro decide entre receita e despesa', () => {
    const linhas = [
      'Pix enviado',
      'Valor: R$ 80,00',
      'Data: 05/11/2026',
      'De: Maria Oliveira',
      'Para: João Pedro da Silva',
    ];
    expect(ler(linhas, 'Maria Clara Oliveira')).toMatchObject({
      tipoTransacao: 'SAIDA',
      descricao: 'Pix para João Pedro da Silva',
      conferir: [],
    });
    // Comprovante que quem pagou mandou para quem recebeu.
    expect(ler(linhas, 'João Silva')).toMatchObject({
      tipoTransacao: 'ENTRADA',
      descricao: 'Pix de Maria Oliveira',
      conferir: [],
    });
    // Só o primeiro nome igual não basta.
    expect(ler(linhas, 'João Souza').tipoTransacao).toBe('SAIDA');
  });

  it('transferência entre contas da mesma pessoa não escolhe o tipo', () => {
    const r = ler(
      [
        'Pix enviado',
        'Valor R$ 10,00',
        'Data 05/11/2026',
        'De: Ana Souza',
        'Para: Ana Souza',
      ],
      'Ana Souza',
    );
    expect(r.tipoTransacao).toBeNull();
    expect(r.conferir).toContain('tipoTransacao');
    expect(r.avisos.join()).toMatch(/entre contas suas/);
  });

  it('"nome:" na linha de baixo, milhar no valor e mensagem do Pix', () => {
    expect(
      ler([
        'Comprovante de pagamento Pix',
        'valor da transação: R$ 1.234,56',
        'data e hora: 03/11/2026 às 14:20',
        'recebedor',
        'nome: Mercado Bom Preço Ltda',
        'CNPJ: 12.345.678/0001-90',
        'mensagem: compras do mês',
        'pagador',
        'nome: Cliente Teste',
      ]),
    ).toEqual({
      valor: 1234.56,
      data: '2026-11-03',
      tipoTransacao: 'SAIDA',
      descricao: 'Pix para Mercado Bom Preço Ltda – compras do mês',
      conferir: [],
      avisos: [],
    });
  });

  it('Pix recebido: valor único sem rótulo é preenchido, mas pede conferência', () => {
    expect(
      ler([
        'Pix recebido',
        'R$ 500,00',
        'Quem pagou',
        'Maria Oliveira',
        'CPF ***.123.456-**',
        'Data',
        '12/11/2026',
      ]),
    ).toMatchObject({
      valor: 500,
      data: '2026-11-12',
      tipoTransacao: 'ENTRADA',
      descricao: 'Pix de Maria Oliveira',
      conferir: ['valor'],
    });
  });

  it('boleto: usa o valor pago e a data do pagamento', () => {
    expect(
      ler([
        'Comprovante de Pagamento de Boleto',
        'Beneficiário: CIA DE ENERGIA ELETRICA',
        'Data de vencimento: 10/11/2026',
        'Data do pagamento: 08/11/2026',
        'Valor do documento: R$ 242,80',
        'Desconto: R$ 0,00',
        'Juros/Multa: R$ 3,10',
        'Valor pago: R$ 245,90',
      ]),
    ).toEqual({
      valor: 245.9,
      data: '2026-11-08',
      tipoTransacao: 'SAIDA',
      descricao: 'Boleto CIA DE ENERGIA ELETRICA',
      conferir: [],
      avisos: [],
    });
  });

  it('vencimento em cima e a data embaixo não vira data do pagamento', () => {
    const r = ler(['Pagamento realizado', 'Vencimento', '10/11/2026']);
    expect(r.data).toBeNull();
  });

  it('compra no cartão e cupom fiscal viram "Compra em ..."', () => {
    expect(
      ler([
        'Compra aprovada',
        'Estabelecimento: Padaria Pão Quente',
        'Valor: R$ 18,40',
        'Data: 02/11/2026 08:10',
      ]),
    ).toMatchObject({
      descricao: 'Compra em Padaria Pão Quente',
      tipoTransacao: 'SAIDA',
      conferir: [],
    });
    expect(
      ler([
        'SUPERMERCADO BOM DIA LTDA',
        'CNPJ 12.345.678/0001-90',
        'DANFE NFC-e Documento Auxiliar',
        'Subtotal R$ 60,00',
        'Desconto R$ 5,00',
        'Valor a pagar R$ 55,00',
        'Dinheiro R$ 100,00',
        'Troco R$ 45,00',
        'Emissão 01/11/2026 19:22:10',
      ]),
    ).toMatchObject({
      valor: 55,
      descricao: 'Compra em SUPERMERCADO BOM DIA LTDA',
      tipoTransacao: 'SAIDA',
    });
  });

  describe('na dúvida, deixa em branco', () => {
    it('dois valores diferentes com o mesmo peso', () => {
      const r = ler([
        'Pix enviado',
        '01/11/2026 10:00',
        'Valor R$ 10,00',
        'Total R$ 25,00',
      ]);
      expect(r.valor).toBeNull();
      expect(r.conferir).toContain('valor');
    });

    it('vários valores sem rótulo', () => {
      expect(ler(['Pix enviado', 'R$ 10,00', 'R$ 25,00']).valor).toBeNull();
    });

    it.each([
      ['Valor R$ 1 234,56', 'espaço no meio do número'],
      ['Valor R$ 1.2345,67', 'milhar malformado'],
      ['Valor R5150,00', 'R$ lido como R5'],
      ['Valor R$ 15000', 'vírgula perdida'],
      ['Valor R$ 150.00', 'vírgula lida como ponto'],
      ['Valor R$ 1.234,567', 'dígito a mais'],
    ])('%s (%s)', (linha) => {
      expect(ler(['Pix enviado', linha]).valor).toBeNull();
    });

    it('datas de pagamento diferentes, impossíveis ou no futuro', () => {
      expect(
        ler(['Pix enviado', 'Data: 01/11/2026', 'Realizado em 03/11/2026'])
          .data,
      ).toBeNull();
      expect(ler(['Pix enviado', 'Data: 31/02/2026']).data).toBeNull();
      expect(ler(['Pix enviado', 'Data: 02/12/2026']).data).toBeNull();
    });

    it('texto que fala em Pix recebido e enviado', () => {
      expect(
        ler(['Pix recebido', 'Pix enviado', 'R$ 1,00']).tipoTransacao,
      ).toBeNull();
    });

    it('documento que não é comprovante', () => {
      expect(
        ler(['Cardápio', 'Pizza R$ 59,90', 'Refrigerante R$ 8,00']),
      ).toMatchObject({ valor: null, data: null, tipoTransacao: null });
    });

    it('texto vazio', () => {
      expect(ler([])).toEqual({
        valor: null,
        data: null,
        tipoTransacao: null,
        descricao: '',
        conferir: ['valor', 'data', 'tipoTransacao', 'descricao'],
        avisos: [],
      });
    });
  });

  it('saldo e tarifa não são confundidos com o valor', () => {
    expect(
      ler([
        'Pix enviado',
        'Saldo: R$ 900,00',
        'Valor: R$ 45,00',
        'Valor da tarifa: R$ 1,00',
      ]).valor,
    ).toBe(45);
  });

  it('corrige O e l lidos no lugar de 0 e 1, só depois de R$', () => {
    expect(ler(['Pix enviado', 'Valor R$ l5O,OO']).valor).toBe(150);
  });

  it.each([
    'Data: 05/11/2026',
    'Data: 05.11.26',
    'Data: 2026-11-05',
    'Data: 05/nov/2026',
    'Realizada em 5 de novembro de 2026',
    'quinta-feira, 05 nov 2026, 10h32',
  ])('formato de data: %s', (linha) => {
    expect(ler(['Pix enviado', linha])).toMatchObject({
      data: '2026-11-05',
    });
    expect(ler(['Pix enviado', linha]).conferir).not.toContain('data');
  });

  describe('ID do Pix', () => {
    const id = (momento: string) => `E12345678${momento}a1B2c3D4e5F`;

    it('traz o dia, convertido de UTC para Brasília', () => {
      expect(diasDoIdPix(id('202611051530'))).toEqual(['2026-11-05']);
      expect(diasDoIdPix(id('202611060130'))).toEqual([
        '2026-11-05',
        '2026-11-06',
      ]);
      expect(diasDoIdPix(id('202613051530'))).toEqual([]);
      expect(diasDoIdPix('E123')).toEqual([]);
    });

    it('confirma a data escrita ou, se não bater, deixa em branco', () => {
      const linhas = ['Pix enviado', 'Data: 05/11/2026', 'ID da transação'];
      expect(ler([...linhas, id('202611051530')]).data).toBe('2026-11-05');
      expect(ler([...linhas, id('202611081530')]).data).toBeNull();
    });

    it('serve de data quando não há outra, mesmo quebrado em duas linhas', () => {
      const inteiro = id('202611051530');
      expect(
        ler(['Pix enviado', inteiro.slice(0, 15), inteiro.slice(15)]),
      ).toMatchObject({ data: '2026-11-05' });
    });
  });

  it('avisa sobre agendamento e devolução', () => {
    expect(
      ler([
        'Comprovante de agendamento',
        'Pix',
        'Valor R$ 10,00',
      ]).avisos.join(),
    ).toMatch(/agendamento/);
    expect(ler(['Pix devolvido', 'Valor R$ 10,00']).avisos.join()).toMatch(
      /devolução/,
    );
  });

  describe('duas leituras do mesmo print', () => {
    const base = ['Pix enviado', 'Data: 05/11/2026', 'Para: Ana Souza'];

    it('iguais: mantém tudo', () => {
      const a = ler([...base, 'Valor R$ 83,00']);
      expect(compararLeituras(a, a)).toEqual(a);
    });

    it('valor diferente (8 lido como 3): valor em branco, resto mantido', () => {
      const r = compararLeituras(
        ler([...base, 'Valor R$ 83,00']),
        ler([...base, 'Valor R$ 33,00']),
      );
      expect(r).toMatchObject({
        valor: null,
        data: '2026-11-05',
        tipoTransacao: 'SAIDA',
        descricao: 'Pix para Ana Souza',
        conferir: ['valor'],
      });
    });
  });

  it('identifica o banco que emitiu, sem confundir com o da outra pessoa', () => {
    expect(
      identificarBanco(
        'Comprovante\nInstituição\nNU PAGAMENTOS - IP\nInstituição: ITAÚ UNIBANCO\nBanco Inter S.A. - Ouvidoria',
      ),
    ).toBe('Inter');
    expect(
      identificarBanco('Instituição: Bradesco\nInstituição: Santander'),
    ).toBeNull();
    expect(identificarBanco('Comprovante de Pix')).toBeNull();
  });
});
