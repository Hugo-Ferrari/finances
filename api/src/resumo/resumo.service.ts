import { BadRequestException, Injectable } from '@nestjs/common';
import { fimDoDia, hojeNoBrasil, inicioDoDia } from '../common/datas';
import { competenciaDe, somarCompetencia } from '../planejamento/calendario';
import { PrismaService } from '../prisma/prisma.service';
import {
  economiaAteDezembro,
  encontrarAssinaturas,
  preverAno,
} from './assinaturas';
import { centavos, resumirMes } from './resumo-mes';

const dia = (d: Date) => d.toISOString().slice(0, 10);
const fimDoMes = (mes: string) =>
  new Date(inicioDoDia(`${somarCompetencia(mes, 1)}-01`).getTime() - 1);

@Injectable()
export class ResumoService {
  constructor(private readonly prisma: PrismaService) {}

  async doMes(usuarioId: number, mesPedido?: string) {
    const hoje = hojeNoBrasil();
    const mes = mesPedido ?? competenciaDe(hoje);
    if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(mes) || mes > competenciaDe(hoje)) {
      throw new BadRequestException(
        'mes deve estar no formato AAAA-MM e não pode ser futuro',
      );
    }
    const [transacoes, movimentos, usuario] = await Promise.all([
      this.prisma.transacao.findMany({
        where: {
          conta: { usuarioId },
          data: {
            gte: inicioDoDia(`${somarCompetencia(mes, -1)}-01`),
            lte: fimDoMes(mes),
          },
        },
        select: {
          tipoTransacao: true,
          valor: true,
          data: true,
          categoriaId: true,
          categoria: { select: { nome: true } },
        },
      }),
      this.prisma.movimentoCaixinha.findMany({
        where: {
          caixinha: { usuarioId },
          tipo: { in: ['DEPOSITO', 'RETIRADA'] },
          data: { gte: inicioDoDia(`${mes}-01`), lte: fimDoMes(mes) },
        },
        select: { tipo: true, valor: true },
      }),
      this.prisma.usuario.findUnique({
        where: { id: usuarioId },
        select: { metaEconomia: true },
      }),
    ]);

    return resumirMes(
      mes,
      hoje,
      transacoes.map((t) => ({
        tipo: t.tipoTransacao,
        valor: Number(t.valor),
        data: dia(t.data),
        categoriaId: t.categoriaId,
        categoria: t.categoria?.nome ?? null,
      })),
      movimentos.reduce(
        (s, m) => s + Number(m.valor) * (m.tipo === 'DEPOSITO' ? 1 : -1),
        0,
      ),
      Number(usuario?.metaEconomia ?? 20),
    );
  }

  async assinaturas(usuarioId: number) {
    const hoje = hojeNoBrasil();
    // 13 meses cobrem o ano corrente inteiro e a média dos últimos meses.
    const desde = `${somarCompetencia(competenciaDe(hoje), -12)}-01`;
    const [transacoes, decisoes] = await Promise.all([
      this.prisma.transacao.findMany({
        where: {
          conta: { usuarioId },
          tipoTransacao: 'SAIDA',
          data: { gte: inicioDoDia(desde), lte: fimDoDia(hoje) },
        },
        select: {
          descricao: true,
          valor: true,
          data: true,
          ocorrenciaRecorrente: {
            select: { recorrente: { select: { parcelasTotal: true } } },
          },
        },
      }),
      this.prisma.assinatura.findMany({ where: { usuarioId } }),
    ]);
    const gastos = transacoes.map((t) => ({
      descricao: t.descricao,
      valor: Number(t.valor),
      data: dia(t.data),
      parcelado: Boolean(t.ocorrenciaRecorrente?.recorrente.parcelasTotal),
    }));

    const status = new Map(decisoes.map((d) => [d.chave, d.status]));
    const lista = encontrarAssinaturas(
      gastos.filter((g) => !g.parcelado),
      hoje,
    ).map((a) => ({
      ...a,
      status: status.get(a.chave) ?? ('PENDENTE' as const),
      economiaAteDezembro: economiaAteDezembro(a, hoje),
    }));
    const confirmadas = lista.filter((a) => a.status === 'CONFIRMADA');
    const total = (
      campo: 'valorMensal' | 'valorAnual' | 'economiaAteDezembro',
    ) => centavos(confirmadas.reduce((s, a) => s + a[campo], 0));

    return {
      assinaturas: lista,
      totalMensal: total('valorMensal'),
      totalAnual: total('valorAnual'),
      economiaAteDezembro: total('economiaAteDezembro'),
      previsao: preverAno(gastos, hoje),
    };
  }

  async decidir(
    usuarioId: number,
    chave: string,
    status: 'CONFIRMADA' | 'IGNORADA' | 'PENDENTE',
  ) {
    if (status === 'PENDENTE') {
      await this.prisma.assinatura.deleteMany({ where: { usuarioId, chave } });
    } else {
      await this.prisma.assinatura.upsert({
        where: { usuarioId_chave: { usuarioId, chave } },
        create: { usuarioId, chave, status },
        update: { status },
      });
    }
    return { chave, status };
  }
}
