import { formatDateTime, formatWeight } from '../format';
import Modal from './Modal';
import StatusBadge from './StatusBadge';

export type BaggageReceipt = {
  etiqueta: string;
  cod_passageiro: number;
  nome: string;
  cpf_mascarado: string;
  cod_voo: number;
  datahora_estimado_partida: string;
  origem: string;
  destino: string;
  assento: string | null;
  peso: number;
  status: string;
  datahora_registro: string;
  total_bagagens: number;
};

/** Baggage dispatch receipt (RF14), with a print button. */
export default function Receipt({ receipt, onClose }: { receipt: BaggageReceipt; onClose: () => void }) {
  return <Modal title="Comprovante de despacho de bagagem" onClose={onClose}>
    <div className="printable ticket">
      <div className="ticket-route">
        <div><span>ETIQUETA</span><strong className="receipt-tag">{receipt.etiqueta}</strong></div>
        <StatusBadge status={receipt.status} />
      </div>
      <div className="ticket-fields">
        <div><span>Passageiro</span><b>{receipt.nome}</b></div>
        <div><span>CPF</span><b>{receipt.cpf_mascarado}</b></div>
        <div><span>Voo</span><b>{receipt.cod_voo} · {receipt.origem} → {receipt.destino}</b></div>
        <div><span>Partida prevista</span><b>{formatDateTime(receipt.datahora_estimado_partida)}</b></div>
        <div><span>Assento</span><b>{receipt.assento ?? '—'}</b></div>
        <div><span>Peso</span><b>{formatWeight(receipt.peso)}</b></div>
        <div><span>Registrada em</span><b>{formatDateTime(receipt.datahora_registro)}</b></div>
        <div><span>Bagagens do passageiro neste voo</span><b>{receipt.total_bagagens}</b></div>
      </div>
    </div>
    <div className="modal-footer no-print">
      <button type="button" className="secondary-button" onClick={onClose}>Fechar</button>
      <button type="button" className="primary-button" onClick={() => window.print()}>Imprimir</button>
    </div>
  </Modal>;
}
