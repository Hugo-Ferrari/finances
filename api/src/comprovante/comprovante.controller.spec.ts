import {
  INestApplication,
  UnprocessableEntityException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaService } from '../prisma/prisma.service';
import { ComprovanteController } from './comprovante.controller';
import { ComprovanteService } from './comprovante.service';

const extrairTextoPdf = jest.fn<Promise<string>, [Buffer]>();
jest.mock('./texto-pdf', () => ({
  extrairTextoPdf: (b: Buffer) => extrairTextoPdf(b),
}));

const COMPROVANTE = [
  'Pix enviado',
  'Valor: R$ 42,90',
  'Data: 05/11/2026 12:00',
  'Para: Padaria Pão Quente',
].join('\n');

describe('rotas de comprovante', () => {
  let app: INestApplication<App>;
  // Só leituras: qualquer gravação quebraria o teste por não existir aqui.
  const prisma = {
    usuario: { findUnique: jest.fn().mockResolvedValue({ nome: 'Ana Souza' }) },
    transacao: {
      findMany: jest.fn().mockResolvedValue([
        {
          descricao: 'Padaria Pao Quente',
          categoriaId: 9,
          categoria: { id: 9, nome: 'Alimentação' },
        },
      ]),
    },
  };

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot({ throttlers: [{ ttl: 60_000, limit: 60 }] }),
      ],
      controllers: [ComprovanteController],
      providers: [
        ComprovanteService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    app = modulo.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    // Simula o usuário autenticado (o JwtGuard global não entra neste teste).
    app.use(
      (
        req: { user?: unknown; headers: Record<string, string> },
        _res: unknown,
        next: () => void,
      ) => {
        req.user = { id: Number(req.headers['x-usuario'] ?? 1) };
        next();
      },
    );
    await app.init();
  });
  afterAll(() => app.close());

  const pdf = (conteudo: Buffer) =>
    request(app.getHttpServer())
      .post('/comprovante/pdf')
      .attach('arquivo', conteudo, 'a.pdf');
  const texto = (corpo: object, usuario = 1) =>
    request(app.getHttpServer())
      .post('/comprovante/texto')
      .set('x-usuario', String(usuario))
      .send(corpo);

  it('lê o PDF e sugere a categoria pelo histórico da própria pessoa', async () => {
    extrairTextoPdf.mockResolvedValueOnce(COMPROVANTE);
    const r = await pdf(Buffer.from('%PDF-1.7')).expect(200);
    expect(r.body).toMatchObject({
      valor: 42.9,
      data: '2026-11-05',
      tipoTransacao: 'SAIDA',
      descricao: 'Pix para Padaria Pão Quente',
      categoriaId: 9,
      conferir: [],
      origem: 'pdf',
    });
    expect(prisma.transacao.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        where: expect.objectContaining({ conta: { usuarioId: 1 } }),
      }),
    );
  });

  it('PDF escaneado → 422 pedindo um print', async () => {
    extrairTextoPdf.mockResolvedValueOnce('  ');
    const r = await pdf(Buffer.from('%PDF-1.7')).expect(
      new UnprocessableEntityException().getStatus(),
    );
    expect((r.body as { message: string }).message).toMatch(/print/);
  });

  it('recusa arquivo que não é PDF, vazio ou acima de 5 MB', async () => {
    await pdf(Buffer.from('oi')).expect(400);
    await request(app.getHttpServer()).post('/comprovante/pdf').expect(400);
    await pdf(Buffer.alloc(5 * 1024 * 1024 + 1)).expect(413);
  });

  it('print: compara as duas leituras', async () => {
    const r = await texto({
      textos: [COMPROVANTE, COMPROVANTE.replace('42,90', '42,30')],
    }).expect(200);
    expect(r.body).toMatchObject({
      valor: null,
      data: '2026-11-05',
      conferir: ['valor'],
      origem: 'print',
    });
  });

  it('valida o corpo e responde 422 quando não há nada para ler', async () => {
    await texto({ textos: [] }).expect(400);
    await texto({ textos: ['a', 'b', 'c'] }).expect(400);
    await texto({ textos: ['x'.repeat(20_001)] }).expect(400);
    await texto({ textos: ['foto do gato'] }).expect(422);
  });

  it('60 leituras por hora por usuário', async () => {
    for (let i = 0; i < 60; i++)
      await texto({ textos: [COMPROVANTE] }, 4).expect(200);
    await texto({ textos: [COMPROVANTE] }, 4).expect(429);
    await texto({ textos: [COMPROVANTE] }, 5).expect(200);
  });
});
