import { formatDateTime } from '../format';
import Modal from './Modal';

export type BoardingPassData = {
  cod_passageiro: number;
  nome: string;
  cod_voo: number;
  datahora_estimado_partida: string;
  origem: string;
  destino: string;
  assento: string;
  datahora_checkin: string;
  datahora_embarque: string | null;
};

/** Boarding pass returned by checkIn, with a print button. */
export default function BoardingPass({ pass, onClose }: { pass: BoardingPassData; onClose: () => void }) {
  return <Modal title="Cartão de embarque" onClose={onClose}>
    <div className="printable ticket">
      <div className="ticket-route">
        <div><span>DE</span><strong>{pass.origem}</strong></div>
        <span className="ticket-plane">✈</span>
        <div><span>PARA</span><strong>{pass.destino}</strong></div>
      </div>
      <div className="ticket-fields">
        <div><span>Passageiro</span><b>{pass.nome}</b></div>
        <div><span>Código</span><b>{pass.cod_passageiro}</b></div>
        <div><span>Voo</span><b>{pass.cod_voo}</b></div>
        <div><span>Partida prevista</span><b>{formatDateTime(pass.datahora_estimado_partida)}</b></div>
        <div><span>Assento</span><b className="ticket-seat">{pass.assento}</b></div>
        <div><span>Check-in</span><b>{formatDateTime(pass.datahora_checkin)}</b></div>
      </div>
    </div>
    <div className="modal-footer no-print">
      <button type="button" className="secondary-button" onClick={onClose}>Fechar</button>
      <button type="button" className="primary-button" onClick={() => window.print()}>Imprimir</button>
    </div>
  </Modal>;
}
