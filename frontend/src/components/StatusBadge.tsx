import { statusLabel, statusTone } from '../format';

export default function StatusBadge({ status }: { status: unknown }) {
  if (status == null || status === '') return <span className="badge tone-neutral">—</span>;
  return <span className={`badge tone-${statusTone(status)}`}>{statusLabel(status)}</span>;
}
