"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, FileBarChart, TrendingUp } from "lucide-react";
import EmptyState from "@/app/components/ui/EmptyState";
import PageHeader from "@/app/components/ui/PageHeader";
import SkeletonCard from "@/app/components/ui/Skeleton";
import { chaveMesAtual, formatarNomeCategoria, nomeDoMes } from "@/app/lib/financas";
import { formatarMoeda } from "@/app/lib/formatters";
import { obterResumoDoMes } from "@/app/services/resumo.service";
import { ResumoDoMes } from "@/app/types/resumo";

function somarMes(mes: string, n: number) {
  const [ano, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(ano, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/** "R$ 50 a mais que em outubro" */
function Diferenca({ valor, referencia, subirEhBom }: { valor: number; referencia: string; subirEhBom: boolean }) {
  if (valor === 0) return <p className="mt-1 text-xs text-muted">Igual a {referencia}</p>;
  return (
    <p className={`num mt-1 text-xs font-semibold ${valor > 0 === subirEhBom ? "text-income" : "text-expense"}`}>
      {formatarMoeda(Math.abs(valor))} {valor > 0 ? "a mais" : "a menos"} que em {referencia}
    </p>
  );
}

function Detalhes({ r }: { r: ResumoDoMes }) {
  const c = r.comparacao;
  const referencia = c ? `${nomeDoMes(c.mes).toLowerCase()}${c.ateODia ? ` até o dia ${c.ateODia}` : ""}` : "";
  const progresso = r.metaValor > 0 ? Math.max(0, Math.min(1, r.guardado / r.metaValor)) : 0;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-sm font-medium text-muted">Entrou</p>
          <p className="num mt-1 text-2xl font-extrabold text-income">{formatarMoeda(r.entradas)}</p>
          {c && <Diferenca valor={c.diferencaEntradas} referencia={referencia} subirEhBom />}
        </div>
        <div className="card p-5">
          <p className="text-sm font-medium text-muted">Saiu</p>
          <p className="num mt-1 text-2xl font-extrabold text-expense">{formatarMoeda(r.saidas)}</p>
          {c && <Diferenca valor={c.diferencaSaidas} referencia={referencia} subirEhBom={false} />}
        </div>
        <div className="card p-5">
          <p className="text-sm font-medium text-muted">{r.sobrou >= 0 ? "Sobrou" : "Faltou"}</p>
          <p className={`num mt-1 text-2xl font-extrabold ${r.sobrou >= 0 ? "text-primary" : "text-expense"}`}>
            {formatarMoeda(Math.abs(r.sobrou))}
          </p>
          <p className="mt-1 text-xs text-muted">{r.lancamentos} {r.lancamentos === 1 ? "lançamento" : "lançamentos"}</p>
        </div>
      </div>

      {r.maiorAlta && (
        <div className="flex items-center gap-3 rounded-2xl bg-warning-light p-4 text-sm text-warning">
          <TrendingUp size={20} className="shrink-0" />
          <p>
            <strong>{formatarNomeCategoria(r.maiorAlta.nome)}</strong> foi o que mais subiu: {formatarMoeda(r.maiorAlta.diferenca)} a mais que em {referencia}.
          </p>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[2fr_1fr]">
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-bold text-primary">Para onde foi o dinheiro</h2>
          {r.categorias.length === 0 && <p className="mt-3 text-sm text-muted">Nenhum gasto neste mês.</p>}
          <ul className="mt-4 flex flex-col gap-4">
            {r.categorias.map((cat) => (
              <li key={cat.categoriaId ?? "sem"}>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="truncate font-semibold text-foreground">{formatarNomeCategoria(cat.nome)}</span>
                  <span className="num shrink-0 font-bold text-foreground">
                    {formatarMoeda(cat.valor)}
                    <span className="ml-2 font-medium text-muted">{Math.round(cat.percentual * 100)}%</span>
                  </span>
                </div>
                <div className="progress mt-1.5">
                  <span className="bg-accent" style={{ width: `${cat.percentual * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-bold text-primary">Guardado em caixinhas</h2>
          <p className="num mt-3 text-2xl font-extrabold text-accent">{formatarMoeda(r.guardado)}</p>
          {r.metaValor > 0 ? (
            <>
              <div className="progress mt-3">
                <span className="bg-accent" style={{ width: `${progresso * 100}%` }} />
              </div>
              <p className="mt-2 text-sm text-muted">
                Meta de {r.metaPercentual}% do que entrou: {formatarMoeda(r.metaValor)}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">A meta aparece quando houver entradas no mês.</p>
          )}
          <Link href="/assinaturas" className="mt-5 inline-block text-sm font-semibold text-accent hover:underline">
            Ver assinaturas e previsão do ano
          </Link>
        </section>
      </div>
    </>
  );
}

function Conteudo() {
  const router = useRouter();
  const pathname = usePathname();
  const atual = chaveMesAtual();
  const pedido = useSearchParams().get("mes") ?? "";
  const mes = /^20\d{2}-(0[1-9]|1[0-2])$/.test(pedido) && pedido <= atual ? pedido : atual;

  const [resumo, setResumo] = useState<ResumoDoMes | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(() => {
    let vale = true;
    obterResumoDoMes(mes)
      .then((r) => {
        if (!vale) return;
        setResumo(r);
        setErro("");
      })
      .catch(() => vale && setErro(mes));
    return () => {
      vale = false;
    };
  }, [mes]);
  useEffect(() => carregar(), [carregar]);

  const ir = (n: number) => router.replace(`${pathname}?mes=${somarMes(mes, n)}`, { scroll: false });
  // Ao trocar de mês, não mostra os números do anterior com o título novo.
  const pronto = resumo?.mes === mes ? resumo : null;

  return (
    <div className="page-container animate-fade-in">
      <PageHeader
        eyebrow={mes === atual ? "Mês em andamento" : "Mês fechado"}
        title={`Resumo de ${nomeDoMes(mes).toLowerCase()}`}
        subtitle="Quanto entrou, quanto saiu e o que mudou em relação ao mês anterior."
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => ir(-1)} aria-label="Mês anterior">
              <ChevronLeft size={17} /> Anterior
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => ir(1)} disabled={mes === atual} aria-label="Próximo mês">
              Próximo <ChevronRight size={17} />
            </button>
          </>
        }
      />
      {erro === mes ? (
        <div className="card flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">Não foi possível carregar o resumo.</p>
          <button type="button" className="btn btn-ghost h-10" onClick={() => { setErro(""); carregar(); }}>Tentar novamente</button>
        </div>
      ) : !pronto ? (
        <SkeletonCard altura={360} />
      ) : pronto.lancamentos === 0 ? (
        <div className="card">
          <EmptyState icon={<FileBarChart size={24} />} title="Nada registrado neste mês" description="O resumo aparece quando houver transações." />
        </div>
      ) : (
        <Detalhes r={pronto} />
      )}
    </div>
  );
}

export default function Page() {
  // useSearchParams precisa de Suspense para a página poder ser pré-renderizada.
  return (
    <Suspense fallback={null}>
      <Conteudo />
    </Suspense>
  );
}
