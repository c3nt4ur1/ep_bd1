import { useState, type FormEvent } from 'react';
import BarChart from '../../components/BarChart';
import DataTable, { type Column } from '../../components/DataTable';
import { ErrorMessage } from '../../components/Feedback';
import { addDays, formatDate } from '../../format';
import { useQuery } from '../../hooks';

type Criterion = 'atrasados' | 'cancelados' | 'ambos';

const CRITERIA: Record<Criterion, string> = {
  atrasados: 'Atrasos',
  cancelados: 'Cancelamentos',
  ambos: 'Atrasos e cancelamentos',
};

type RankingRow = {
  posicao: number;
  cod_icao: string;
  nome: string;
  cidade: string;
  total_voos: number;
  atrasados: number;
  cancelados: number;
  ocorrencias: number;
};

type Params = { inicio: string; fim: string; minAtraso: string; criterio: Criterion; limite: string };

const COLUMNS: Column<RankingRow>[] = [
  { key: 'posicao', header: 'Posição', render: (row) => <b>{row.posicao}º</b> },
  { key: 'cod_icao', header: 'Aeroporto', render: (row) => <>{row.cod_icao}<small className="cell-note">{row.nome} · {row.cidade}</small></> },
  { key: 'total_voos', header: 'Voos no período', align: 'right' },
  { key: 'atrasados', header: 'Atrasados', align: 'right' },
  { key: 'cancelados', header: 'Cancelados', align: 'right' },
  { key: 'ocorrencias', header: 'Ocorrências', align: 'right', render: (row) => <b>{row.ocorrencias}</b> },
];

/** RF16: ranking of the X airports with the most delays (> Y minutes) and/or cancellations. */
export default function DelayRanking({ operationDate }: { operationDate: string }) {
  const [form, setForm] = useState<Params>({ inicio: operationDate, fim: addDays(operationDate, 6), minAtraso: '15', criterio: 'ambos', limite: '5' });
  const [applied, setApplied] = useState<Params | null>(null);
  const [formError, setFormError] = useState('');
  const ranking = useQuery<RankingRow>(
    applied ? 'getDelayRanking' : null,
    applied ? [applied.inicio, applied.fim, Number(applied.minAtraso), applied.criterio, Number(applied.limite)] : [],
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    const minDelay = Number(form.minAtraso);
    const limit = Number(form.limite);
    if (!form.inicio || !form.fim || form.fim < form.inicio) {
      setFormError('Informe um intervalo em que o fim não seja anterior ao início.');
      return;
    }
    if (!Number.isInteger(minDelay) || minDelay < 0 || !Number.isInteger(limit) || limit < 1) {
      setFormError('O atraso mínimo deve ser um número inteiro de minutos (0 ou mais) e a quantidade, um inteiro maior que 0.');
      return;
    }
    setFormError('');
    if (applied && JSON.stringify(applied) === JSON.stringify(form)) ranking.reload();
    else setApplied({ ...form });
  }

  return <>
    <form onSubmit={submit}>
      <div className="form-grid report-form five">
        <label>Início<input type="date" value={form.inicio} onChange={(event) => setForm({ ...form, inicio: event.target.value })} required /></label>
        <label>Fim<input type="date" value={form.fim} onChange={(event) => setForm({ ...form, fim: event.target.value })} required /></label>
        <label>Atraso mínimo (min)<input type="number" min="0" step="1" value={form.minAtraso} onChange={(event) => setForm({ ...form, minAtraso: event.target.value })} required /></label>
        <label>Critério
          <select value={form.criterio} onChange={(event) => setForm({ ...form, criterio: event.target.value as Criterion })}>
            {Object.entries(CRITERIA).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>Quantidade de aeroportos<input type="number" min="1" step="1" value={form.limite} onChange={(event) => setForm({ ...form, limite: event.target.value })} required /></label>
      </div>
      <div className="form-footer">
        <span className="selected-hint">Cada voo conta no aeroporto de origem. Atrasado = partida mais de Y minutos após a prevista. Empates na última posição entram.</span>
        <button className="primary-button" disabled={ranking.loading}>{ranking.loading ? 'Gerando…' : 'Gerar ranking  →'}</button>
      </div>
    </form>
    <ErrorMessage message={formError || ranking.error} />
    {applied && <>
      <p className="result-count">{CRITERIA[applied.criterio]} · atraso &gt; {applied.minAtraso} min · {formatDate(applied.inicio)} a {formatDate(applied.fim)}</p>
      <BarChart bars={ranking.data.map((row) => ({ label: `${row.posicao}º ${row.cod_icao} — ${row.cidade}`, value: row.ocorrencias }))} />
      <DataTable columns={COLUMNS} rows={ranking.data} rowKey={(row) => row.cod_icao} loading={ranking.loading} empty="Nenhum aeroporto com ocorrências no período." />
    </>}
  </>;
}
