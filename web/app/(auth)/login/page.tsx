"use client";

import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthStore } from "../../store/auth.store";
import { buscarUsuario, login } from "../../services/auth.service";
import { mensagemDeErro } from "../../lib/erros";
import axios from "axios";
import Button from "../../components/ui/Button";
import LayoutAuth from "../../components/auth/LayoutAuth";
import { usePaginaPronta } from "../../hooks/usePaginaPronta";

function LoginPage() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [lembrarDeMim, setLembrarDeMim] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const paginaPronta = usePaginaPronta();
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  // Servidor gratuito dormindo leva até ~1 min para acordar: avisa em vez de parecer travado.
  const [demorando, setDemorando] = useState(false);

  useEffect(() => {
    if (!carregando) return;
    const timer = setTimeout(() => setDemorando(true), 5_000);
    return () => {
      clearTimeout(timer);
      setDemorando(false);
    };
  }, [carregando]);

  const setUsuario = useAuthStore((state) => state.setUsuario);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro("");

    try {
      setCarregando(true);
      const resposta = await login({ email, senha, lembrarDeMim });
      // A API nova já devolve o usuário no login (uma ida ao servidor a menos).
      setUsuario(resposta.usuario ?? (await buscarUsuario()));
      router.replace("/dashboard");
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      setErro(
        status === 401
          ? "Não foi possível entrar. Confira seu e-mail e senha."
          : mensagemDeErro(error, "Não foi possível conectar. Tente novamente em instantes."),
      );
    } finally {
      setCarregando(false);
    }
  }

  return (
    <LayoutAuth subtitulo="Entre para acompanhar quanto entra, quanto sai e quanto você guarda.">
      <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="form-label">E-mail</label>
          <div className="form-input-group auth-field">
            <Mail size={17} className="shrink-0 text-muted-light" />
            <input
              id="email"
              type="email"
              name="email"
              placeholder="exemplo@gmail.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="form-input-control"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="senha" className="form-label">Senha</label>
          <div className="form-input-group auth-field">
            <Lock size={17} className="shrink-0 text-muted-light" />
            <input
              id="senha"
              type={mostrarSenha ? "text" : "password"}
              name="senha"
              placeholder="Sua senha"
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="form-input-control"
            />
            <button
              type="button"
              aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
              onClick={() => setMostrarSenha((v) => !v)}
              className="shrink-0 text-muted-light transition-colors hover:text-foreground"
            >
              {mostrarSenha ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-muted">
          <input
            type="checkbox"
            checked={lembrarDeMim}
            onChange={(e) => setLembrarDeMim(e.target.checked)}
          />
          Lembrar de mim
        </label>

        {erro && (
          <div
            role="alert"
            className="rounded-xl border border-expense/20 bg-expense-light px-4 py-3 text-sm font-medium text-expense animate-fade-in"
          >
            {erro}
          </div>
        )}

        <Button
          type="submit"
          loading={carregando}
          disabled={!paginaPronta}
          size="lg"
          className="auth-botao"
        >
          {carregando ? "Entrando..." : "Entrar"}
        </Button>

        {demorando && (
          <p role="status" className="text-center text-xs leading-5 text-muted animate-fade-in">
            O servidor estava em repouso e está acordando. Pode levar até 1 minuto, só na primeira vez.
          </p>
        )}
      </form>

      <div className="my-6 flex items-center gap-3 text-xs text-muted-light">
        <span className="h-px flex-1 bg-border" />
        Ainda não tem conta?
        <span className="h-px flex-1 bg-border" />
      </div>
      <Link href="/cadastro" className="auth-botao-secundario">
        Criar conta grátis
      </Link>
    </LayoutAuth>
  );
}

export default LoginPage;
