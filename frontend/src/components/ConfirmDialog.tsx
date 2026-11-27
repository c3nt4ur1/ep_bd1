import { useState, type FormEvent, type ReactNode } from 'react';
import { errorMessage } from '../api';
import { ErrorMessage } from './Feedback';
import Modal from './Modal';

type ConfirmDialogProps = {
  title: ReactNode;
  /** Form fields or explanation shown above the buttons. */
  children: ReactNode;
  confirmLabel: string;
  /** Runs the write operation. A thrown error is shown inside the dialog. */
  onConfirm: () => Promise<void>;
  onClose: () => void;
  danger?: boolean;
  disabled?: boolean;
  wide?: boolean;
};

/**
 * Confirmation step for write operations: the user reviews the data, confirms,
 * and any rule violated in the database is shown with its message.
 */
export default function ConfirmDialog({
  title,
  children,
  confirmLabel,
  onConfirm,
  onClose,
  danger = false,
  disabled = false,
  wide = false,
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onConfirm();
      setBusy(false);
    } catch (requestError) {
      setError(errorMessage(requestError));
      setBusy(false);
    }
  }

  return (
    <Modal title={title} onClose={busy ? () => undefined : onClose} wide={wide}>
      <form onSubmit={submit} className="dialog-form">
        {children}
        <ErrorMessage message={error} />
        <div className="modal-footer">
          <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>Cancelar</button>
          <button className={danger ? 'danger-button' : 'primary-button'} disabled={busy || disabled}>
            {busy ? 'Processando…' : confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
