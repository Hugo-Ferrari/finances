import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { RecorrenteCalc } from '../planejamento/calendario';
import { PlanejamentoService } from '../planejamento/planejamento.service';
import { PrismaService } from '../prisma/prisma.service';
import { calcularAvisos, montarMensagem } from './avisos';
import { SERVICO_DE_PUSH } from './dto/notificacao.dto';
import { NotificacaoController } from './notificacao.controller';
import { NotificacaoService } from './notificacao.service';

const sendNotification = jest.fn();
jest.mock('web-push', () => ({
  sendNotification: (...a: unknown[]) => sendNotification(...a) as unknown,
}));

const conta = (dados: Partial<RecorrenteCalc>): RecorrenteCalc => ({
  id: 1,
  descricao: 'Aluguel',
  valor: 1200,
  tipo: 'SAIDA',
  inicio: '2026-10-11',
  parcelasTotal: null,
  parcelaInicial: 1,
  ehSalario: false,
  ativo: true,
  criadoEm: '2026-12-01',
  ocorrencias: [],
  ...dados,
});
const vazio = {
  hoje: '2026-12-10',
  recorrentes: [],
  orcamentos: [],
  teveMesAnterior: false,
};

describe('avisos do dia', () => {
  const titulos = (e: object) =>
    calcularAvisos({ ...vazio, ...e }).map((a) => a.titulo);

  it('conta que vence amanhã, hoje e atrasada; paga, futura e salário não', () => {
    expect(titulos({ recorrentes: [conta({})] })).toEqual([
      'Aluguel vence amanhã',
    ]);
    expect(titulos({ recorrentes: [conta({ inicio: '2026-10-10' })] })).toEqual(
      ['Aluguel vence hoje'],
    );
    expect(titulos({ recorrentes: [conta({ inicio: '2026-10-09' })] })).toEqual(
      ['Aluguel está atrasada'],
    );
    expect(
      titulos({
        recorrentes: [
          conta({ ocorrencias: [{ competencia: '2026-12', paga: true }] }),
          conta({ inicio: '2026-10-12' }),
          conta({ tipo: 'ENTRADA', ehSalario: true }),
        ],
      }),
    ).toEqual([]);
  });

  it('limite: avisa a partir de 80% e de novo ao passar', () => {
    const com = (gasto: number) => ({
      orcamentos: [{ categoriaId: 3, nome: 'Lazer', limite: 100, gasto }],
    });
    expect(titulos(com(79.99))).toEqual([]);
    expect(titulos(com(80))).toEqual(['Lazer já usou 80% do limite']);
    expect(titulos(com(100))).toEqual(['Lazer já usou 100% do limite']);
    expect(titulos(com(100.01))).toEqual(['Limite de Lazer ultrapassado']);
  });

  it('resumo do mês passado só nos primeiros dias e se houve lançamentos', () => {
    expect(titulos({ hoje: '2027-01-03', teveMesAnterior: true })).toEqual([
      'Seu resumo de dezembro está pronto',
    ]);
    expect(titulos({ hoje: '2027-01-03' })).toEqual([]);
    expect(titulos({ hoje: '2027-01-08', teveMesAnterior: true })).toEqual([]);
  });

  it('vários avisos viram uma mensagem só', () => {
    const avisos = calcularAvisos({
      ...vazio,
      recorrentes: [conta({}), conta({ id: 2, descricao: 'Luz' })],
    });
    expect(montarMensagem(avisos)).toMatchObject({
      titulo: 'Você tem 2 avisos',
      href: '/avisos',
    });
    expect(montarMensagem(avisos.slice(0, 1)).titulo).toBe(
      'Aluguel vence amanhã',
    );
  });
});

describe('endereço de push', () => {
  it.each([
    ['https://fcm.googleapis.com/fcm/send/abc', true],
    ['https://updates.push.services.mozilla.com/wpush/v2/x', true],
    ['https://web.push.apple.com/Q1', true],
    ['https://wns2-bn3p.notify.windows.com/w/?token=x', true],
    ['http://fcm.googleapis.com/x', false],
    ['https://169.254.169.254/latest', false],
    ['https://fcm.googleapis.com.site.com/x', false],
    ['https://site.com/fcm.googleapis.com/x', false],
    ['https://fcm.googleapis.com@site.com/x', false],
  ])('%s → %s', (endereco, aceito) => {
    expect(SERVICO_DE_PUSH.test(endereco)).toBe(aceito);
  });
});

describe('envio diário', () => {
  let app: INestApplication<App>;
  let feitos: { chave: string }[] = [];
  const hoje = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(new Date());
  const prisma = {
    usuario: { findMany: jest.fn().mockResolvedValue([{ id: 7 }]) },
    orcamento: { findMany: jest.fn().mockResolvedValue([]) },
    transacao: {
      groupBy: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    notificacao: {
      findMany: jest.fn(() => Promise.resolve(feitos)),
      createMany: jest.fn(({ data }: { data: { chave: string }[] }) => {
        feitos = data;
      }),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    inscricaoPush: {
      count: jest.fn().mockResolvedValue(1),
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 1, endpoint: 'e', p256dh: 'p', auth: 'a' }]),
      deleteMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const ambiente = { ...process.env };

  beforeAll(async () => {
    Object.assign(process.env, {
      CRON_SECRET: 'segredo',
      VAPID_PUBLIC_KEY: 'pub',
      VAPID_PRIVATE_KEY: 'priv',
      VAPID_SUBJECT: 'mailto:a@b.c',
    });
    const modulo = await Test.createTestingModule({
      controllers: [NotificacaoController],
      providers: [
        NotificacaoService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: PlanejamentoService,
          useValue: {
            recorrentesParaCalculo: () =>
              Promise.resolve([conta({ inicio: hoje, criadoEm: hoje })]),
          },
        },
      ],
    }).compile();
    app = modulo.createNestApplication();
    app.use((req: { user?: object }, _: unknown, next: () => void) => {
      req.user = { id: 7 };
      next();
    });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
  });
  beforeEach(() => {
    feitos = [];
    sendNotification.mockReset().mockResolvedValue({});
    prisma.inscricaoPush.deleteMany.mockClear();
  });
  afterAll(async () => {
    process.env = ambiente;
    await app.close();
  });

  const enviar = (autorizacao = 'Bearer segredo') =>
    request(app.getHttpServer())
      .get('/notificacao/enviar')
      .set('authorization', autorizacao);

  it('sem o segredo certo → 401 e nada é enviado', async () => {
    await enviar('Bearer errado').expect(401);
    await request(app.getHttpServer()).get('/notificacao/enviar').expect(401);
    delete process.env.CRON_SECRET;
    await enviar('Bearer undefined').expect(401);
    process.env.CRON_SECRET = 'segredo';
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it('envia uma vez e não repete na próxima execução', async () => {
    const r = await enviar().expect(200);
    expect(r.body).toEqual({ usuarios: 1, enviadas: 1, falhas: 0 });
    expect(
      JSON.parse((sendNotification.mock.calls as string[][])[0][1]),
    ).toMatchObject({ titulo: 'Aluguel vence hoje' });
    await enviar().expect(200);
    expect(sendNotification).toHaveBeenCalledTimes(1);
  });

  const postar = (rota: string) =>
    request(app.getHttpServer()).post(`/notificacao/${rota}`).expect(200);

  it('depois de um lançamento avisa na hora, sem repetir', async () => {
    expect((await postar('verificar')).body).toEqual({ enviadas: 1 });
    expect((await postar('verificar')).body).toEqual({ enviadas: 0 });
    await enviar().expect(200);
    expect(sendNotification).toHaveBeenCalledTimes(1);
  });

  it('sem aparelho cadastrado não tenta enviar', async () => {
    prisma.inscricaoPush.count.mockResolvedValueOnce(0);
    expect((await postar('verificar')).body).toEqual({ enviadas: 0 });
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it('teste chega mesmo sem aviso novo e conta a recusa', async () => {
    feitos = [{ chave: 'x' }];
    expect((await postar('teste')).body).toEqual({ aparelhos: 1, enviadas: 1 });
    expect(feitos).toEqual([{ chave: 'x' }]);
    sendNotification.mockRejectedValueOnce({ statusCode: 403 });
    expect((await postar('teste')).body).toEqual({ aparelhos: 1, enviadas: 0 });
  });

  it('aparelho que desinstalou é removido; falha passageira tenta de novo depois', async () => {
    sendNotification.mockRejectedValueOnce({ statusCode: 410 });
    await enviar().expect(200);
    expect(prisma.inscricaoPush.deleteMany).toHaveBeenCalledTimes(1);
    sendNotification.mockRejectedValueOnce({ statusCode: 500 });
    await enviar().expect(200);
    expect(prisma.inscricaoPush.deleteMany).toHaveBeenCalledTimes(1);
    expect(feitos).toEqual([]);
  });
});
