import { ReactNode } from "react";
import NextImage from "next/image";
import { ShieldCheck } from "lucide-react";
import Autoria from "../Autoria";

interface LayoutAuthProps {
  subtitulo: string;
  children: ReactNode;
}

/**
 * Tela de entrada (login e cadastro): uma coluna só, centralizada, igual no
 * celular e no desktop. Marca em destaque no topo e as ações logo abaixo.
 */
export default function LayoutAuth({ subtitulo, children }: LayoutAuthProps) {
  return (
    <main className="flex min-h-svh w-full flex-col items-center bg-background px-6 pb-8 pt-14 sm:pt-20">
      <div className="flex w-full max-w-sm flex-1 flex-col animate-fade-in">
        <header className="flex flex-col items-center text-center">
          <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-primary shadow-md">
            <NextImage src="/icons/icon-192.png" alt="" width={64} height={64} priority />
          </span>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-primary">FinLogic</h1>
          <p className="mt-2 text-sm leading-6 text-muted">{subtitulo}</p>
        </header>

        <div className="mt-10 flex flex-1 flex-col">{children}</div>
      </div>

      <p className="mt-10 flex items-center gap-2 text-xs text-muted">
        <ShieldCheck size={13} />
        Seus dados são protegidos com segurança.
      </p>
      <Autoria className="mt-4" />
    </main>
  );
}
