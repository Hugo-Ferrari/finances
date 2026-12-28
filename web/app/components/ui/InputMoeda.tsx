"use client";

import { formatarDigitosMoeda } from "@/app/lib/formatters";

interface InputMoedaProps {
  id: string;
  name?: string;
  /** Texto já formatado ("1.234,56"). Para obter o número, use lerValor(). */
  valor: string;
  onChange(valor: string): void;
  className?: string;
}

/** Campo de dinheiro como nos apps de banco: os números entram pelos centavos. */
export default function InputMoeda({ id, name, valor, onChange, className = "" }: InputMoedaProps) {
  // Sem seleção, o cursor fica sempre no fim: é por lá que os números entram.
  function manterCursorNoFim(e: React.SyntheticEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const fim = input.value.length;
    if (input.selectionStart === input.selectionEnd && input.selectionEnd !== fim) {
      input.setSelectionRange(fim, fim);
    }
  }

  return (
    <input
      id={id}
      name={name}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={formatarDigitosMoeda(valor)}
      onChange={(e) => onChange(formatarDigitosMoeda(e.target.value))}
      onSelect={manterCursorNoFim}
      className={`form-input-control ${className}`}
    />
  );
}
