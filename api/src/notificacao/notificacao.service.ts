import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as webpush from 'web-push';
import { fimDoDia, hojeNoBrasil, inicioDoDia } from '../common/datas';
import {
  competenciaDe,
  somarCompetencia,
  somarDias,
} from '../planejamento/calendario';
import { PlanejamentoService } from '../planejamento/planejamento.service';
import { PrismaService } from '../prisma/prisma.service';
import { calcularAvisos, montarMensagem } from './avisos';
import type { InscricaoDto } from './dto/notificacao.dto';

/** Depois disso o controle de lido/enviado não serve mais (as chaves são mensais). */
const DIAS_GUARDADOS = 120;
const USUARIOS_POR_VEZ = 5;

@Injectable()
export class NotificacaoService {
  private readonly logger = new Logger(NotificacaoService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly planejamento: PlanejamentoService,
  ) {}

  private vapid() {
    const {
      VAPID_PUBLIC_KEY: publicKey,
      VAPID_PRIVATE_KEY: privateKey,
      VAPID_SUBJECT: subject,
    } = process.env;
    return publicKey && privateKey && subject
      ? { publicKey, privateKey, subject }
      : null;
  }

  /** Null quando o servidor não tem as chaves: a tela esconde a opção. */
  chavePublica() {
    return { chave: this.vapid()?.publicKey ?? null };
  }

  private async avisosDe(usuarioId: number) {
    const hoje = hojeNoBrasil();
    const mes = competenciaDe(hoje);
    const periodo = { gte: inicioDoDia(`${mes}-01`), lte: fimDoDia(hoje) };
    const [recorrentes, orcamentos, gastos, mesAnterior] = await Promise.all([
      this.planejamento.recorrentesParaCalculo(usuarioId),
      this.prisma.orcamento.findMany({
        where: { usuarioId },
        select: {
          categoriaId: true,
          valor: true,
          categoria: { select: { nome: true } },
        },
      }),
      this.prisma.transacao.groupBy({
        by: ['categoriaId'],
        where: {
          conta: { usuarioId },
          tipoTransacao: 'SAIDA',
          data: periodo,
        },
        _sum: { valor: true },
      }),
      this.prisma.transacao.findFirst({
        where: {
          conta: { usuarioId },
          data: {
            gte: inicioDoDia(`${somarCompetencia(mes, -1)}-01`),
            lt: periodo.gte,
          },
        },
        select: { id: true },
      }),
    ]);
    const gastoDa = new Map(
      gastos.map((g) => [g.categoriaId, Number(g._sum.valor ?? 0)]),
    );
    return calcularAvisos({
      hoje,
      recorrentes,
      orcamentos: orcamentos.map((o) => ({
        categoriaId: o.categoriaId,
        nome: o.categoria.nome,
        limite: Number(o.valor),
        gasto: gastoDa.get(o.categoriaId) ?? 0,
      })),
      teveMesAnterior: mesAnterior !== null,
    });
  }

  async listar(usuarioId: number) {
    const avisos = await this.avisosDe(usuarioId);
    const lidas = await this.prisma.notificacao.findMany({
      where: {
        usuarioId,
        chave: { in: avisos.map((a) => a.chave) },
        lidaEm: { not: null },
      },
      select: { chave: true },
    });
    const jaLidas = new Set(lidas.map((l) => l.chave));
    return avisos.map((a) => ({ ...a, lida: jaLidas.has(a.chave) }));
  }

  /** Marca como lidos os avisos de agora (a pessoa abriu a tela). */
  async marcarLidas(usuarioId: number) {
    const chaves = (await this.avisosDe(usuarioId)).map((a) => a.chave);
    await this.registrar(usuarioId, chaves, 'lidaEm');
    return { marcadas: chaves.length };
  }

  private async registrar(
    usuarioId: number,
    chaves: string[],
    campo: 'lidaEm' | 'enviadaEm',
  ) {
    if (!chaves.length) return;
    const agora = new Date();
    await this.prisma.$transaction([
      this.prisma.notificacao.createMany({
        data: chaves.map((chave) => ({ usuarioId, chave })),
        skipDuplicates: true,
      }),
      this.prisma.notificacao.updateMany({
        where: { usuarioId, chave: { in: chaves }, [campo]: null },
        data: { [campo]: agora },
      }),
    ]);
  }

  async inscrever(usuarioId: number, dto: InscricaoDto) {
    if (!this.vapid())
      throw new ServiceUnavailableException(
        'As notificações ainda não estão configuradas no servidor.',
      );
    const dados = {
      usuarioId,
      p256dh: dto.keys.p256dh,
      auth: dto.keys.auth,
    };
    // Mesmo aparelho, outra pessoa: passa a ser de quem entrou por último.
    await this.prisma.inscricaoPush.upsert({
      where: { endpoint: dto.endpoint },
      create: { endpoint: dto.endpoint, ...dados },
      update: dados,
    });
    return { ativa: true };
  }

  async cancelar(usuarioId: number, endpoint: string) {
    await this.prisma.inscricaoPush.deleteMany({
      where: { usuarioId, endpoint },
    });
    return { ativa: false };
  }

  /** Rotina diária: envia só o que ainda não foi enviado nem lido. */
  async enviarPendentes() {
    const vapid = this.vapid();
    if (!vapid)
      throw new ServiceUnavailableException('Chaves VAPID não configuradas.');
    const usuarios = await this.prisma.usuario.findMany({
      where: { inscricoesPush: { some: {} } },
      select: { id: true },
    });
    let enviadas = 0;
    let falhas = 0;
    for (let i = 0; i < usuarios.length; i += USUARIOS_POR_VEZ) {
      const lote = await Promise.allSettled(
        usuarios
          .slice(i, i + USUARIOS_POR_VEZ)
          .map((u) => this.enviarPara(u.id, vapid)),
      );
      for (const r of lote) {
        if (r.status === 'fulfilled') enviadas += r.value;
        else {
          falhas++;
          this.logger.error(`Falha ao avisar um usuário: ${String(r.reason)}`);
        }
      }
    }
    await this.prisma.notificacao.deleteMany({
      where: {
        criadaEm: {
          lt: inicioDoDia(somarDias(hojeNoBrasil(), -DIAS_GUARDADOS)),
        },
      },
    });
    return { usuarios: usuarios.length, enviadas, falhas };
  }

  private async enviarPara(
    usuarioId: number,
    vapidDetails: NonNullable<ReturnType<NotificacaoService['vapid']>>,
  ): Promise<number> {
    const avisos = await this.avisosDe(usuarioId);
    const feitos = await this.prisma.notificacao.findMany({
      where: {
        usuarioId,
        chave: { in: avisos.map((a) => a.chave) },
        OR: [{ enviadaEm: { not: null } }, { lidaEm: { not: null } }],
      },
      select: { chave: true },
    });
    const ja = new Set(feitos.map((f) => f.chave));
    const novos = avisos.filter((a) => !ja.has(a.chave));
    if (!novos.length) return 0;

    const { enviadas } = await this.entregar(
      usuarioId,
      montarMensagem(novos),
      vapidDetails,
    );
    if (enviadas)
      await this.registrar(
        usuarioId,
        novos.map((a) => a.chave),
        'enviadaEm',
      );
    return enviadas;
  }

  /** Logo depois de um lançamento: não espera a rotina do dia seguinte. */
  async verificar(usuarioId: number) {
    const vapid = this.vapid();
    if (!vapid) return { enviadas: 0 };
    const aparelhos = await this.prisma.inscricaoPush.count({
      where: { usuarioId },
    });
    return {
      enviadas: aparelhos ? await this.enviarPara(usuarioId, vapid) : 0,
    };
  }

  /** Mensagem de teste, para a pessoa ver que o aparelho recebe. */
  async testar(usuarioId: number) {
    const vapid = this.vapid();
    if (!vapid)
      throw new ServiceUnavailableException(
        'As notificações ainda não estão configuradas no servidor.',
      );
    return this.entregar(
      usuarioId,
      {
        titulo: 'Notificações funcionando',
        texto: 'É por aqui que o FinLogic vai avisar você.',
        href: '/avisos',
      },
      vapid,
    );
  }

  private async entregar(
    usuarioId: number,
    conteudo: ReturnType<typeof montarMensagem>,
    vapidDetails: NonNullable<ReturnType<NotificacaoService['vapid']>>,
  ) {
    const inscricoes = await this.prisma.inscricaoPush.findMany({
      where: { usuarioId },
    });
    const mensagem = JSON.stringify(conteudo);
    let enviadas = 0;
    for (const { id, endpoint, p256dh, auth } of inscricoes) {
      try {
        await webpush.sendNotification(
          { endpoint, keys: { p256dh, auth } },
          mensagem,
          { vapidDetails, TTL: 12 * 3600, timeout: 10_000 },
        );
        enviadas++;
      } catch (erro) {
        const status = (erro as { statusCode?: number }).statusCode;
        // O aparelho desinstalou ou bloqueou: não adianta tentar de novo.
        if (status === 404 || status === 410) {
          await this.prisma.inscricaoPush.deleteMany({ where: { id } });
        } else {
          this.logger.warn(`Push recusado (status ${status ?? 'sem status'})`);
        }
      }
    }
    return { aparelhos: inscricoes.length, enviadas };
  }
}
