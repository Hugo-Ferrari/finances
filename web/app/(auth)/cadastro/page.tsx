"use client";

import { Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cadastro } from "../../services/auth.service";
import Button from "../../components/ui/Button";
import LayoutAuth from "../../components/auth/LayoutAuth";
import { usePaginaPronta } from "../../hooks/usePaginaPronta";

function CadastroPage() {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [aceitouTermos, setAceitouTermos] = useState(false);
  const paginaPronta = usePaginaPronta();
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro("");

    try {
      setCarregando(true);
      const response = await cadastro({ nome, email, senha });
      if (response) router.push("/login");
    } catch {
      setErro("Não foi possível criar sua conta. Verifique os dados e tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <LayoutAuth subtitulo="Crie sua conta e comece a organizar seu dinheiro.">
      <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <label htmlFor="nome" className="form-label">Nome completo</label>
          <div className="form-input-group auth-field">
            <User size={17} className="shrink-0 text-muted-light" />
            <input
              id="nome"
              type="text"
              name="nome"
              placeholder="Seu nome completo"
              autoComplete="name"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="form-input-control"
            />
          </div>
        </div>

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
              placeholder="Mínimo 8 caracteres"
              autoComplete="new-password"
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
          <p className="text-xs text-muted-light">
            Mínimo de 8 caracteres, contendo letras e números.
          </p>
        </div>

        <label className="flex cursor-pointer items-start gap-3 text-xs leading-5 text-muted">
          <input
            type="checkbox"
            required
            checked={aceitouTermos}
            onChange={(e) => setAceitouTermos(e.target.checked)}
            className="mt-0.5 shrink-0"
          />
          <span>
            Concordo com os{" "}
            <a href="/termos" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
              Termos de Uso
            </a>{" "}
            e a{" "}
            <a href="/privacidade" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
              Política de Privacidade
            </a>
            .
          </span>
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
          {carregando ? "Criando conta..." : "Criar conta"}
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs text-muted-light">
        <span className="h-px flex-1 bg-border" />
        Já tem uma conta?
        <span className="h-px flex-1 bg-border" />
      </div>
      <Link href="/login" className="auth-botao-secundario">
        Entrar
      </Link>
    </LayoutAuth>
  );
}

export default CadastroPage;