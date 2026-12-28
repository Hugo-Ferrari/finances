import { ReactNode } from "react";
import SinoAvisos from "./SinoAvisos";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

/** Cabeçalho padrão de todas as telas internas. */
export default function PageHeader({ eyebrow, title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="page-header relative z-[15]">
      <div className="min-w-0 pr-16 lg:pr-0">
        {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header-actions flex flex-wrap items-center gap-3 lg:ml-auto lg:justify-end lg:self-start">{actions}</div>}
      <SinoAvisos />
    </header>
  );
}
