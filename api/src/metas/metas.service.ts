import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CaixinhaService } from 'src/caixinha/caixinha.service';
import { paraCalculo } from 'src/planejamento/planejamento.service';
import {
  competenciaDe,
  somarCompetencia,
  somarDias,
} from 'src/planejamento/calendario';
import { hojeNoBrasil, inicioDoDia } from 'src/common/datas';
import {
  avaliarMesAtual,
  avaliarObjetivos,
  calcularSequencia,
  EntradaMetas,
  Fechamento,
  gerarAlertas,
  historico,
  maiorEstouro,
} from './metas';
import { avaliarConquistas, montarContexto } from './conquistas';

const dia = (d: Date) => d.toISOString().slice(0, 10);

@Injectable()
export class MetasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly caixinhaService: CaixinhaService,
  ) {}

  /** Tudo da tela de metas: mês atual, sequência, objetivos, avisos e conquistas. */
  async resumo(usuarioId: number) {
    const hoje = hojeNoBrasil();
    const [
      usuario,
      transacoes,
      categorias,
      orcamentos,
      recorrentes,
      caixinhas,
      aportes,
    ] = await Promise.all([
      this.prisma.usuario.findUnique({
        where: { id: usuarioId },
        select: { metaEconomia: true },
      }),
      this.prisma.transacao.findMany({
        where: { conta: { usuarioId } },
        select: {
          tipoTransacao: true,
          valor: true,
          data: true,
          categoriaId: true,
        },
      }),
      this.prisma.categoria.count({ where: { usuarioId } }),
      this.prisma.orcamento.findMany({
        where: { usuarioId },
        select: {
          categoriaId: true,
          valor: true,
          categoria: { select: { nome: true } },
        },
      }),
      this.prisma.recorrente.findMany({
        where: { usuarioId },
        include: {
          ocorrencias: { select: { competencia: true, transacaoId: true } },
        },
      }),
      this.caixinhaService.listar(usuarioId),
      this.prisma.movimentoCaixinha.findMany({
        where: {
          caixinha: { usuarioId },
          tipo: { in: ['DEPOSITO', 'RETIRADA'] },
          data: { gte: inicioDoDia(somarDias(hoje, -90)) },
        },
        select: { caixinhaId: true, tipo: true, valor: true, data: true },
      }),
    ]);

    // Ritmo de cada caixinha: depósitos - retiradas dos últimos 90 dias.
    // E o guardado no mês atual, que alimenta a barra da meta.
    const competenciaAtual = competenciaDe(hoje);
    const aportePorCaixinha = new Map<number, number>();
    let guardadoMes = 0;
    for (const m of aportes) {
      const v = Number(m.valor) * (m.tipo === 'DEPOSITO' ? 1 : -1);
      if (competenciaDe(dia(m.data)) === competenciaAtual) guardadoMes += v;
      aportePorCaixinha.set(
        m.caixinhaId,
        (aportePorCaixinha.get(m.caixinhaId) ?? 0) + v,
      );
    }

    const entrada: EntradaMetas = {
      hoje,
      metaPercentual: Number(usuario?.metaEconomia ?? 20),
      guardadoMes,
      transacoes: transacoes.map((t) => ({
        tipo: t.tipoTransacao,
        valor: Number(t.valor),
        data: dia(t.data),
        categoriaId: t.categoriaId,
      })),
      orcamentos: orcamentos.map((o) => ({
        categoriaId: o.categoriaId,
        nome: o.categoria.nome,
        valor: Number(o.valor),
      })),
      recorrentes: recorrentes.map(paraCalculo),
      caixinhas: caixinhas.map((c) => ({
        id: c.id,
        nome: c.nome,
        saldo: c.saldo,
        rendimentoTotal: c.rendimentoTotal,
        criadaEm: dia(c.criadaEm),
        valorMeta: c.valorMeta,
        dataAlvo: c.dataAlvo,
        aporteLiquido90d: aportePorCaixinha.get(c.id) ?? 0,
      })),
    };

    const meses = historico(entrada);
    const mesAtual = avaliarMesAtual(entrada);
    const sequencia = calcularSequencia(meses, mesAtual);
    const objetivos = avaliarObjetivos(entrada);

    const ultimo = meses.at(-1);
    const fechamento: Fechamento | null =
      ultimo && ultimo.competencia === somarCompetencia(competenciaDe(hoje), -1)
        ? { ...ultimo, maiorEstouro: maiorEstouro(entrada, ultimo.competencia) }
        : null;

    const conquistas = avaliarConquistas(
      montarContexto(entrada, meses, objetivos, {
        totalCategorias: categorias,
      }),
    );
    const salvas = await this.registrarConquistas(
      usuarioId,
      conquistas.filter((c) => c.desbloqueada).map((c) => c.codigo),
    );

    return {
      hoje,
      metaPercentual: entrada.metaPercentual,
      mesAtual,
      sequencia,
      historico: meses.slice(-12),
      fechamento,
      objetivos,
      alertas: gerarAlertas(entrada, mesAtual, fechamento, objetivos),
      conquistas: conquistas.map((c) => {
        const salva = salvas.get(c.codigo);
        return {
          ...c,
          // Depois de ganha, a conquista fica (mesmo que o número caia).
          desbloqueada: Boolean(salva),
          progresso: salva ? 1 : c.progresso,
          desbloqueadaEm: salva ? salva.desbloqueadaEm : null,
          nova: salva ? !salva.vista : false,
        };
      }),
    };
  }

  /** Grava as conquistas ganhas agora e devolve todas as do usuário. */
  private async registrarConquistas(usuarioId: number, codigos: string[]) {
    const buscar = () =>
      this.prisma.conquista.findMany({
        where: { usuarioId },
        select: { codigo: true, desbloqueadaEm: true, vista: true },
      });
    let salvas = await buscar();
    const ja = new Set(salvas.map((s) => s.codigo));
    const novas = codigos.filter((c) => !ja.has(c));
    if (novas.length) {
      await this.prisma.conquista.createMany({
        data: novas.map((codigo) => ({ usuarioId, codigo })),
        skipDuplicates: true,
      });
      salvas = await buscar();
    }
    return new Map(salvas.map((s) => [s.codigo, s]));
  }

  /** A pessoa já viu as conquistas novas (some o destaque "nova"). */
  async marcarVistas(usuarioId: number) {
    const { count } = await this.prisma.conquista.updateMany({
      where: { usuarioId, vista: false },
      data: { vista: true },
    });
    return { marcadas: count };
  }
}
