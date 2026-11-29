import { useState } from 'react';
import { runQuery } from '../api';
import AirportSelect from '../components/AirportSelect';
import ConfirmDialog from '../components/ConfirmDialog';
import { ErrorMessage, Loading } from '../components/Feedback';
import { fromDateTimeInput } from '../format';
import { useQuery } from '../hooks';
import type { Airport, Aircraft } from '../types';

type CreatedFlight = {
  cod_voo: number;
  datahora_estimado_partida: string;
};

type FlightForm = {
  cod_voo: string;
  cod_aeronave: string;
  origem: string;
  destino: string;
  partida: string;
  chegada: string;
  observacoes: string;
};

const EMPTY_FORM: FlightForm = {
  cod_voo: '',
  cod_aeronave: '',
  origem: '',
  destino: '',
  partida: '',
  chegada: '',
  observacoes: '',
};

type CreateFlightDialogProps = {
  airports: Airport[];
  airportsLoading: boolean;
  airportsError: string;
  onCreated: (flight: CreatedFlight) => void;
  onClose: () => void;
};

export default function CreateFlightDialog({
  airports,
  airportsLoading,
  airportsError,
  onCreated,
  onClose,
}: CreateFlightDialogProps) {
  const aircraft = useQuery<Aircraft>('listAircraft');
  const [form, setForm] = useState(EMPTY_FORM);
  const code = Number(form.cod_voo);
  const valid = /^\d+$/.test(form.cod_voo) && Number.isSafeInteger(code) && code > 0
    && Boolean(form.cod_aeronave && form.origem && form.destino && form.partida && form.chegada)
    && form.origem !== form.destino
    && form.chegada > form.partida
    && form.observacoes.length <= 500;

  function update(field: keyof FlightForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function createFlight() {
    const [flight] = await runQuery<CreatedFlight>('createFlight', [
      code,
      Number(form.cod_aeronave),
      form.origem,
      form.destino,
      fromDateTimeInput(form.partida),
      fromDateTimeInput(form.chegada),
      form.observacoes.trim(),
    ]);
    if (!flight) throw new Error('A API não retornou o voo criado.');
    onCreated(flight);
  }

  return <ConfirmDialog
    title="Criar voo"
    confirmLabel="Criar voo"
    onConfirm={createFlight}
    onClose={onClose}
    disabled={!valid || aircraft.loading || airportsLoading}
    wide
  >
    <p>Informe o número do voo e a programação. O número pode ser reutilizado em outra data.</p>
    <div className="form-grid">
      <label>Número do voo
        <input type="number" min="1" step="1" value={form.cod_voo} onChange={(event) => update('cod_voo', event.target.value)} required />
      </label>
      <label>Aeronave
        <select value={form.cod_aeronave} onChange={(event) => update('cod_aeronave', event.target.value)} required>
          <option value="">Selecione…</option>
          {aircraft.data.map((item) => (
            <option key={item.cod_aeronave} value={item.cod_aeronave} disabled={item.status_atual !== 'em_operacao'}>
              {item.cod_aeronave} — {item.fabricante} {item.modelo}
              {item.status_atual !== 'em_operacao' ? ' (indisponível)' : ''}
            </option>
          ))}
        </select>
      </label>
      <AirportSelect label="Origem" value={form.origem} onChange={(value) => update('origem', value)} airports={airports} emptyLabel="Selecione…" required />
      <AirportSelect label="Destino" value={form.destino} onChange={(value) => update('destino', value)} airports={airports} emptyLabel="Selecione…" required />
      <label>Partida prevista
        <input type="datetime-local" value={form.partida} onChange={(event) => update('partida', event.target.value)} required />
      </label>
      <label>Chegada prevista
        <input type="datetime-local" value={form.chegada} onChange={(event) => update('chegada', event.target.value)} required />
      </label>
      <label className="wide">Observações <span>(opcional, até 500 caracteres)</span>
        <textarea rows={3} maxLength={500} value={form.observacoes} onChange={(event) => update('observacoes', event.target.value)} />
      </label>
    </div>
    {(aircraft.loading || airportsLoading) && <Loading label="Carregando dados…" />}
    <ErrorMessage message={aircraft.error || airportsError} />
    {!aircraft.loading && !aircraft.error && !aircraft.data.some((item) => item.status_atual === 'em_operacao') && (
      <ErrorMessage message="Não há aeronaves em operação disponíveis para selecionar." />
    )}
    {form.origem && form.origem === form.destino && <ErrorMessage message="Origem e destino devem ser diferentes." />}
    {form.partida && form.chegada && form.chegada <= form.partida && <ErrorMessage message="A chegada prevista deve ser posterior à partida prevista." />}
    {form.observacoes.length > 500 && <ErrorMessage message="As observações devem ter no máximo 500 caracteres." />}
  </ConfirmDialog>;
}
