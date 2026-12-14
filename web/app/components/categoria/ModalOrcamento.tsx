"use client";

import { useState } from "react";
import Modal from "@/app/components/caixinha/Modal";
import { atualizarOrcamento, criarOrcamento, excluirOrcamento } from "@/app/services/orcamento.service";
import { formatarNomeCategoria, lerValor, Orcamento } from "@/app/lib/financas";
import { mensagemDeErro } from "@/app/lib/erros";

interface Props {
  categoria: { id: number; nome: string };
  /** Orçamento atual da categoria (null = ainda sem limite). */
  orcamento: Orcamento | null;
  onFechar: () => void;
  /** Devolve o orçamento salvo, ou null se o limite foi removido. */
  onSalvo: (orcamento: Orcamento | null) => void;
}

/** Cria, altera ou remove o limite mensal de uma categoria sem mexer na categoria. */
export default function ModalOrcamento({ categoria, orcamento, onFechar, onSalvo }: Props) {
  const [valor, setValor] = useState(
    orcamento ? Number(orcamento.valor).toFixed(2).replace(".", ",") : "",
  );
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function executar(acao: () => Promise<Orcamento | null>) {
    setSalvando(true);
    setErro("");
    try {
      onSalvo(await acao());
    } catch (error) {
      setErro(mensagemDeErro(error, "Não foi possível salvar o limite."));
      setSalvando(false);
    }
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const numero = Math.round(lerValor(valor) * 100) / 100;
    if (!Number.isFinite(numero) || numero <= 0) {
      setErro("Informe um limite maior que zero.");
      return;
    }
    executar(() =>
      orcamento
        ? atualizarOrcamento(orcamento.id, numero)
        : criarOrcamento({ categoriaId: categoria.id, valor: numero }),
    );
  }

  return (
    <Modal
      titulo={orcamento ? "Editar limite" : "Definir limite"}
      descricao={`Quanto você pretende gastar em ${formatarNomeCategoria(categoria.nome)} por mês.`}
      onFechar={onFechar}
      bloqueado={salvando}
    >
      <form onSubmit={salvar} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label htmlFor="limite-categoria" className="form-label">Limite mensal</label>
          <div className="form-input-group">
            <span className="text-sm font-bold text-muted">R$</span>
            <input
              id="limite-categoria"
              inputMode="decimal"
              autoFocus
              placeholder="0,00"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              className="form-input-control num font-bold"
            />
          </div>
        </div>

        {erro && <p role="alert" className="text-sm font-medium text-expense">{erro}</p>}

        <div className="modal-actions">
          {orcamento && (
            <button
              type="button"
              className="btn btn-ghost h-10 text-expense sm:mr-auto"
              disabled={salvando}
              onClick={() => executar(() => excluirOrcamento(orcamento.id).then(() => null))}
            >
              Remover limite
            </button>
          )}
          <button type="button" className="btn btn-ghost h-10" onClick={onFechar} disabled={salvando}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary h-10" disabled={salvando}>
            {salvando ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
