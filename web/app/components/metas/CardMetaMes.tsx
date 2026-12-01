import Link from "next/link";
import { CalendarClock, PiggyBank, Settings2, Wallet } from "lucide-react";
import { formatarMoeda } from "@/app/lib/formatters";
import { nomeDoMes } from "@/app/lib/financas";
import { MesAtual, StatusMes } from "@/app/types/metas";

const STATUS: Record<StatusMes, { selo: string; titulo: string; cor: string }> = {
  NO_RITMO: { selo: "No ritmo", titulo: "Meta no caminho", cor: "bg-secondary text-primary" },
  PERTO: { selo: "Quase lá", titulo: "Falta pouco", cor: "bg-amber-200 text-amber-900" },
  EM_RISCO: { selo: "Em risco", titulo: "Meta em risco", cor: "bg-rose-200 text-rose-900" },
  NEGATIVO: { selo: "No vermelho", titulo: "Gastos acima do que entra", cor: "bg-rose-200 text-rose-900" },
  SEM_RENDA: { selo: "Sem entradas", titulo: "Registre o que entrou", cor: "bg-white/15 text-white" },
};

function textoStatus(m: MesAtual, pct: string): string {
  switch (m.status) {
    case "NO_RITMO":
      return m.folga > 0
        ? `Pela projeção, você guarda ${formatarMoeda(m.projecao)} este mês. Ainda dá para gastar ${formatarMoeda(m.folga)} sem perder a meta.`
        : `Pela projeção, você bate a meta na conta certa. Evite gastos extras até o fim do mês.`;
    case "PERTO":
      return `Faltam ${formatarMoeda(m.falta)} para guardar ${pct} da renda. Segurar um pouco os gastos resolve.`;
    case "EM_RISCO":
      return `Do jeito que está, faltam ${formatarMoeda(m.falta)} para a meta. Você ainda tem ${m.diasRestantes} ${m.diasRestantes === 1 ? "dia" : "dias"} para virar o jogo.`;
    case "NEGATIVO":
      return m.projecao < 0
        ? `Pela projeção, o mês fecha ${formatarMoeda(-m.projecao)} no vermelho. Reveja as maiores despesas.`
        : "Você já gastou mais do que recebeu. Reveja as maiores despesas.";
    default:
      return "Quando as entradas do mês forem registradas (ou o salário estiver no planejamento), mostramos quanto falta para a meta.";
  }
}

/** Destaque da tela de metas: como está a meta de economia do mês atual. */
export default function CardMetaMes({ mes, metaPercentual }: { mes: MesAtual; metaPercentual: number }) {
  const pct = `${metaPercentual.toLocaleString("pt-BR")}%`;
  const status = STATUS[mes.status];
  const semRenda = mes.status === "SEM_RENDA";
  const percentual = Math.round(mes.progresso * 100);

  const blocos = [
    { icone: Wallet, rotulo: "Já sobrou", valor: formatarMoeda(mes.economia), destaque: mes.economia >= 0 },
    { icone: CalendarClock, rotulo: "Contas fixas a pagar", valor: formatarMoeda(mes.saidasPendentes), destaque: false },
    mes.status === "NO_RITMO"
      ? { icone: PiggyBank, rotulo: "Pode gastar sem perder a meta", valor: formatarMoeda(mes.folga), destaque: true }
      : { icone: PiggyBank, rotulo: "Falta para a meta", valor: formatarMoeda(mes.falta), destaque: false },
  ];

  return (
    <section className="hero-card p-6 sm:p-8" aria-label="Meta do mês">
      <div className="relative z-10 grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">
              Meta de {nomeDoMes(mes.competencia).toLowerCase()} · guardar {pct}
            </p>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${status.cor}`}>
              {status.selo}
            </span>
          </div>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{status.titulo}</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-white/75">{textoStatus(mes, pct)}</p>

          {!semRenda && (
            <div className="mt-6">
              <div className="flex items-end justify-between gap-3 text-sm">
                <span className="num font-bold">
                  {formatarMoeda(Math.max(0, mes.projecao))}
                  <span className="font-medium text-white/60"> de {formatarMoeda(mes.metaValor)}</span>
                </span>
                <span className="num font-bold text-secondary">{percentual}%</span>
              </div>
              <div
                className="mt-2 h-3 overflow-hidden rounded-full bg-white/12 ring-1 ring-white/10"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percentual}
                aria-label="Progresso da meta do mês"
              >
                <span
                  className={`block h-full rounded-full transition-all duration-700 ${mes.status === "NO_RITMO" ? "bg-secondary" : mes.status === "PERTO" ? "bg-amber-300" : "bg-rose-300"}`}
                  style={{ width: `${Math.max(percentual, 2)}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-white/55">
                Projeção do fim do mês: o que já sobrou{mes.entradasPendentes > 0 ? ", mais o que ainda vai entrar" : ""}, menos as contas fixas pendentes.
                {mes.aguardandoRenda && ` Contando com ${formatarMoeda(mes.entradasPendentes)} que ainda vão entrar.`}
              </p>
            </div>
          )}

          <Link href="/configuracoes" className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-white/70 hover:text-white">
            <Settings2 size={14} /> Ajustar a meta de economia
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1">
          {blocos.map(({ icone: Icone, rotulo, valor, destaque }) => (
            <div key={rotulo} className="rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
              <p className="flex items-center gap-1.5 text-xs font-medium text-white/60">
                <Icone size={14} className="text-secondary" /> {rotulo}
              </p>
              <p className={`num mt-1 text-lg font-bold ${destaque ? "text-secondary" : ""}`}>{valor}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
