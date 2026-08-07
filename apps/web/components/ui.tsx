import type { ReactNode } from 'react';

export function StatusBadge({ status }: { status: string }) {
  const labels: Record<string, string> = {
    DRAFT: 'Rascunho',
    PROCESSING: 'Processando',
    REVIEW: 'Em revisão',
    CONFIRMED: 'Confirmado',
    FAILED: 'Inválido',
    PENDING: 'Pendente',
    REJECTED: 'Rejeitada',
  };
  return (
    <span className={`status status--${status.toLowerCase()}`}>
      {labels[status] ?? status}
    </span>
  );
}

export function Loading({
  children = 'Carregando…',
}: {
  children?: ReactNode;
}) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" /> {children}
    </div>
  );
}

export function ErrorNotice({ message }: { message: string }) {
  return (
    <div className="notice notice--error" role="alert">
      {message}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
