import type { ReactNode } from 'react';

export function ErrorMessage({ message }: { message: string }) {
  if (!message) return null;
  return <div className="message error" role="alert">⚠ {message}</div>;
}

export function SuccessMessage({ children }: { children: ReactNode }) {
  return <div className="message success" role="status">✓ {children}</div>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="empty-result">{children}</p>;
}

export function Loading({ label = 'Carregando…' }: { label?: string }) {
  return <p className="empty-result loading-text">{label}</p>;
}
