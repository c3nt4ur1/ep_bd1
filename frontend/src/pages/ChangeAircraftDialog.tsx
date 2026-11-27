import { useState } from 'react';
import { runQuery } from '../api';
import ConfirmDialog from '../components/ConfirmDialog';
import { ErrorMessage, Loading } from '../components/Feedback';
import StatusBadge from '../components/StatusBadge';
import { formatNumber } from '../format';
import { useQuery } from '../hooks';
import type { FlightKey } from '../navigation';
import type { FlightInfo } from '../types';

type Candidate = {
  cod_aeronave: number;
  modelo: string;
  qtd_assentos: number;
  autonomia_km: number;
  status_atual: string | null;
  distancia_km: number | null;
  passageiros_ativos: number;
  atual: boolean;
  apta: boolean;
  motivo: string | null;
};

type ChangeResult = { aeronave_anterior: number; aeronave_nova: number; assentos_liberados: number };

type ChangeAircraftDialogProps = {
  flight: FlightKey;
  info: FlightInfo;
  onDone: (message: string) => void;
  onClose: () => void;
};

/** RF04: pick an eligible aircraft (eligible ones first, with the reason for the others). */
export default function ChangeAircraftDialog({ flight, info, onDone, onClose }: ChangeAircraftDialogProps) {
  const candidates = useQuery<Candidate>('findAvailableAircraft', [flight.cod_voo, flight.datahora_estimado_partida]);
  const [selected, setSelected] = useState<number | null>(null);
  const [reason, setReason] = useState('');

  async function confirm() {
    const [result] = await runQuery<ChangeResult>('changeFlightAircraft', [
      flight.cod_voo, flight.datahora_estimado_partida, selected, reason.trim(),
    ]);
    const cleared = result?.assentos_liberados ?? 0;
    onDone(`Aeronave do voo ${info.cod_voo} alterada de ${result?.aeronave_anterior} para ${result?.aeronave_nova}.`
      + (cleared > 0 ? ` ${cleared} passageiro(s) ficaram sem assento e precisam de nova atribuição.` : ''));
  }

  const first = candidates.data[0];
  return <ConfirmDialog title={`Trocar aeronave — voo ${info.cod_voo}`} confirmLabel="Trocar aeronave" onConfirm={confirm} onClose={onClose} disabled={selected == null} wide>
    <p>
      Aeronave atual: <b>{info.cod_aeronave}</b> ({info.modelo_aeronave}).
      {first && ` Rota de ${formatNumber(first.distancia_km)} km com ${first.passageiros_ativos} passageiro(s) ativo(s).`}
    </p>
    <ErrorMessage message={candidates.error} />
    {candidates.loading && candidates.data.length === 0 ? <Loading /> : (
      <div className="candidate-list" role="radiogroup">
        {candidates.data.map((candidate) => (
          <label key={candidate.cod_aeronave} className={`candidate ${candidate.apta ? '' : 'disabled'} ${selected === candidate.cod_aeronave ? 'selected' : ''}`}>
            <input
              type="radio"
              name="aircraft"
              value={candidate.cod_aeronave}
              disabled={!candidate.apta}
              checked={selected === candidate.cod_aeronave}
              onChange={() => setSelected(candidate.cod_aeronave)}
            />
            <span className="candidate-main"><b>{candidate.cod_aeronave}</b> · {candidate.modelo}<small>{candidate.qtd_assentos} assentos · autonomia {formatNumber(candidate.autonomia_km)} km</small></span>
            <StatusBadge status={candidate.status_atual} />
            <span className={candidate.apta ? 'candidate-ok' : 'candidate-reason'}>{candidate.apta ? 'Apta' : candidate.motivo}</span>
          </label>
        ))}
      </div>
    )}
    <div className="form-grid">
      <label className="wide">Motivo da troca <span>(opcional, fica no histórico do voo)</span>
        <input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={400} />
      </label>
    </div>
  </ConfirmDialog>;
}
