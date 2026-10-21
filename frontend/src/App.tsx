import { FormEvent, useEffect, useState } from 'react';

type QueryResponse = { message?: string; data?: unknown };
type Passenger = Record<string, unknown> & {
  cod_passageiro?: string | number;
  nome?: string;
};
type Flight = {
  cod_voo?: string | number;
  datahora_estimado_partida?: string;
  assento?: string;
  status?: string;
};

const presets = [
  { title: 'Buscar passageiro', query: 'findPassenger', parameters: ['Maria da Silva'], icon: '◉' },
];

async function callApi(path: string, options?: RequestInit): Promise<QueryResponse> {
  const response = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || `Erro ${response.status} ao consultar a API.`);
  return body;
}

function Icon({ children }: { children: string }) {
  return <span className="icon" aria-hidden="true">{children}</span>;
}

function QueryResult({ data }: { data: unknown }) {
  if (!Array.isArray(data) || data.length === 0) {
    return <p className="empty-result">{Array.isArray(data) ? 'Nenhum registro encontrado.' : String(data ?? 'Sem dados retornados.')}</p>;
  }

  const rows = data.filter((row): row is Record<string, unknown> => (
    typeof row === 'object' && row !== null && !Array.isArray(row)
  ));
  if (rows.length === 0) {
    return <p className="empty-result">{data.map(String).join(', ')}</p>;
  }

  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  return <div className="result-table-wrap"><table className="result-table"><thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>{columns.map((column) => <td key={column}>{row[column] == null ? '—' : String(row[column])}</td>)}</tr>)}</tbody></table></div>;
}

function passengerRows(data: unknown): Passenger[] {
  if (!Array.isArray(data)) return [];
  return data.filter((row): row is Passenger => (
    typeof row === 'object' && row !== null && !Array.isArray(row)
  ));
}

function passengerLabel(key: string) {
  return {
    cod_passageiro: 'Código',
    nome: 'Nome',
    nacionalidade: 'Nacionalidade',
    data_nascimento: 'Data de nascimento',
    cod_voo: 'Código do voo',
    datahora_estimado_partida: 'Data do voo',
    assento: 'Assento',
    status: 'Status',
  }[key] || key;
}

function passengerValue(value: unknown) {
  if (value == null) return '—';
  if (typeof value === 'object') {
    const jsonValue = value as { type?: string; value?: string };
    if (jsonValue.type === 'jsonb' && typeof jsonValue.value === 'string') {
      try {
        return JSON.stringify(JSON.parse(jsonValue.value), null, 2);
      } catch {
        return jsonValue.value;
      }
    }
    return JSON.stringify(value);
  }
  return String(value);
}

function jsonbContent(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;
  const jsonValue = value as { type?: string; value?: string };
  if (jsonValue.type === 'jsonb' && typeof jsonValue.value === 'string') {
    try {
      return JSON.parse(jsonValue.value);
    } catch {
      return [];
    }
  }
  return value;
}

function passengerFlights(passenger: Passenger): Flight[] {
  const flights = jsonbContent(passenger.voos);
  return Array.isArray(flights) ? flights.filter((flight): flight is Flight => (
    typeof flight === 'object' && flight !== null
  )) : [];
}

function flightDate(value: string | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('pt-BR');
}

function PassengerProfile({ passenger, onBack }: { passenger: Passenger; onBack: () => void }) {
  const flights = passengerFlights(passenger);
  return <div className="passenger-profile">
    <button className="back-button" onClick={onBack}>← Voltar para resultados</button>
    <section className="profile-hero">
      <div className="profile-avatar">◉</div>
      <div><p className="eyebrow">PERFIL DO PASSAGEIRO</p><h2>{String(passenger.nome || 'Passageiro')}</h2><p className="muted">Código {String(passenger.cod_passageiro ?? '—')}</p></div>
    </section>
    <section className="profile-info">
      <h3>Dados pessoais</h3>
      <div className="profile-fields">
        {Object.entries(passenger).filter(([key]) => key !== 'voos').map(([key, value]) => <div className="profile-field" key={key}><span>{passengerLabel(key)}</span><strong>{passengerValue(value)}</strong></div>)}
      </div>
    </section>
    <section className="profile-info">
      <div className="profile-section-heading"><div><h3>Voos do passageiro</h3><p>{flights.length} voo{flights.length === 1 ? '' : 's'} associado{flights.length === 1 ? '' : 's'}</p></div></div>
      {flights.length > 0 ? <div className="flight-table-wrap"><table className="flight-table"><thead><tr><th>Voo</th><th>Data do voo</th><th>Assento</th><th>Status</th></tr></thead><tbody>{flights.map((flight, index) => <tr key={`${String(flight.cod_voo)}-${index}`}><td>{String(flight.cod_voo ?? '—')}</td><td>{flightDate(flight.datahora_estimado_partida)}</td><td>{String(flight.assento ?? '—')}</td><td><span className={`flight-status ${String(flight.status || '').toLowerCase()}`}>{String(flight.status ?? '—')}</span></td></tr>)}</tbody></table></div> : <p className="empty-result">Este passageiro não possui voos associados.</p>}
    </section>
  </div>;
}

function PassengerDetails({ passenger }: { passenger: Passenger }) {
  return <div className="passenger-details">
    {Object.entries(passenger).map(([key, value]) => (
      <div className="detail-item" key={key}>
        <span>{passengerLabel(key)}</span>
        <strong>{passengerValue(value)}</strong>
      </div>
    ))}
  </div>;
}

export default function App() {
  const [active, setActive] = useState('Visão geral');
  const [health, setHealth] = useState<'checking' | 'online' | 'offline'>('checking');
  const [passengerCode, setPassengerCode] = useState('');
  const [passengerName, setPassengerName] = useState('');
  const [passengers, setPassengers] = useState<Passenger[]>([]);
  const [selectedPassenger, setSelectedPassenger] = useState<Passenger[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    callApi('/api/health')
      .then(() => setHealth('online'))
      .catch(() => setHealth('offline'));
  }, []);

  function applyPreset(preset: typeof presets[number]) {
    setActive('Passageiros');
    setPassengerName(String(preset.parameters[0] ?? ''));
    setPassengerCode('');
    setPassengers([]);
    setSelectedPassenger(null);
    setHasSearched(false);
    setError('');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setPassengers([]);
    setSelectedPassenger(null);
    setHasSearched(true);
    try {
      const code = passengerCode.trim();
      const name = passengerName.trim();
      if (!code && !name) throw new Error('Informe o código ou o nome do passageiro.');
      const response = await callApi('/api/query', {
        method: 'POST',
        body: JSON.stringify({ query: 'findPassenger', parameters: [code, `%${name}%`] }),
      });
      setPassengers(passengerRows(response.data));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Não foi possível completar a consulta.');
    } finally {
      setLoading(false);
    }
  }

  async function selectPassenger(passenger: Passenger) {
    const code = passenger.cod_passageiro;
    if (code == null) {
      setError('O resultado não possui código de passageiro.');
      return;
    }
    setLoadingDetails(true);
    setError('');
    try {
      const response = await callApi('/api/query', {
        method: 'POST',
        body: JSON.stringify({
          query: 'getPassengerInfo',
          parameters: [`%${String(passenger.nome || '')}%`, String(code)],
        }),
      });
      const details = passengerRows(response.data);
      setSelectedPassenger(details.length > 0 ? details : null);
      if (details.length === 0) setError('Não foi possível encontrar os detalhes desse passageiro.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Não foi possível carregar os detalhes.');
    } finally {
      setLoadingDetails(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">✦</span><span>sky<span>ops</span></span></div>
        <div className="workspace-label">CENTRO DE OPERAÇÕES</div>
        <nav>
          {['Visão geral', 'Voos', 'Frota', 'Passageiros'].map((item, index) => (
            <button className={active === item ? 'nav-item active' : 'nav-item'} onClick={() => setActive(item)} key={item}>
              <Icon>{['⌂', '✈', '◈', '◉'][index]}</Icon>{item}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="api-state"><span className={`status-dot ${health}`} /> API backend <strong>{health === 'online' ? 'online' : health === 'checking' ? 'verificando' : 'offline'}</strong></div>
          <div className="user"><span className="avatar">AO</span><span><b>Admin operações</b><small>SkyOps Brasil</small></span><span className="more">•••</span></div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar"><div><span className="breadcrumb">Operações / </span><b>{active}</b></div><div className="top-actions"><span className="date">20 out, 2026</span><button className="notification">♢<i /></button><button className="profile">AO</button></div></header>
        <div className="content">
          <section className="page-heading"><div><p className="eyebrow">TERÇA-FEIRA, 20 DE OUTUBRO</p><h1>{active === 'Visão geral' ? 'Bom dia, equipe' : active} <span>✦</span></h1><p className="muted">Acompanhe e gerencie as operações da sua companhia.</p></div><button className="primary-button" onClick={() => { setActive('Passageiros'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>＋ Consultar passageiros</button></section>

          {active === 'Visão geral' && <><section className="metric-grid">
            <article className="metric-card"><div className="metric-top"><span>VOOS HOJE</span><span className="metric-icon blue">✈</span></div><strong>128</strong><small className="positive">↑ 8,4% <em>vs. ontem</em></small><div className="spark blue-spark">╱╲╱╱╲╱╲╱</div></article>
            <article className="metric-card"><div className="metric-top"><span>EM OPERAÇÃO</span><span className="metric-icon green">✓</span></div><strong>42 <small>/ 48</small></strong><small className="positive">87,5% <em>da frota ativa</em></small><div className="progress"><span style={{ width: '87.5%' }} /></div></article>
            <article className="metric-card"><div className="metric-top"><span>PASSAGEIROS</span><span className="metric-icon purple">◉</span></div><strong>9.482</strong><small className="positive">↑ 12,1% <em>vs. ontem</em></small><div className="spark purple-spark">╲╱╱╲╱╲╱╲</div></article>
            <article className="metric-card alert-card"><div className="metric-top"><span>ATENÇÃO</span><span className="metric-icon orange">!</span></div><strong>06</strong><small className="warning">ocorrências abertas</small><div className="alert-bar"><span /> 2 críticas · 4 acompanhamentos</div></article>
          </section>

          <section className="dashboard-grid">
            <article className="panel activity-panel"><div className="panel-heading"><div><h2>Movimentação de voos</h2><p>Partidas e chegadas nas próximas 24 horas</p></div><select aria-label="Período"><option>Próximas 24h</option><option>Hoje</option></select></div><div className="chart"><div className="y-axis"><span>60</span><span>40</span><span>20</span><span>0</span></div><div className="chart-area"><div className="grid-lines" /><div className="bars"><i style={{ height: '36%' }} /><i style={{ height: '50%' }} /><i style={{ height: '42%' }} /><i style={{ height: '68%' }} /><i className="highlight" style={{ height: '88%' }} /><i style={{ height: '56%' }} /><i style={{ height: '77%' }} /><i style={{ height: '44%' }} /><i style={{ height: '60%' }} /><i style={{ height: '74%' }} /><i style={{ height: '48%' }} /><i style={{ height: '65%' }} /></div><div className="x-axis"><span>06h</span><span>09h</span><span>12h</span><span>15h</span><span>18h</span><span>21h</span></div></div></div><div className="legend"><span><i className="legend-dot purple-dot" /> Partidas <b>74</b></span><span><i className="legend-dot blue-dot" /> Chegadas <b>54</b></span></div></article>
            <article className="panel status-panel"><div className="panel-heading"><div><h2>Status operacional</h2><p>Distribuição da frota atual</p></div><button className="text-button" onClick={() => { setActive('Frota'); }}>Ver frota →</button></div><div className="donut-wrap"><div className="donut"><div><strong>48</strong><small>aeronaves</small></div></div><div className="status-list"><div><i className="green-dot" /><span>Em operação</span><b>42</b></div><div><i className="orange-dot" /><span>Em manutenção</span><b>04</b></div><div><i className="gray-dot" /><span>Indisponível</span><b>02</b></div></div></div><div className="status-note">A disponibilidade da frota está <b>4,2% acima</b> da média mensal.</div></article>
          </section>

          <section className="lower-grid">
            <article className="panel"><div className="panel-heading"><div><h2>Acesso rápido</h2><p>Acesse as funcionalidades mais usadas</p></div><button className="text-button" onClick={() => setActive('Passageiros')}>Passageiros →</button></div><div className="quick-list">{presets.map((preset, index) => <button className="quick-item" key={preset.title} onClick={() => applyPreset(preset)}><span className={`quick-icon q${index}`}>{preset.icon}</span><span><b>{preset.title}</b><small>Pesquisar passageiros</small></span><span className="arrow">→</span></button>)}</div></article>
            <article className="panel"><div className="panel-heading"><div><h2>Atividade recente</h2><p>Últimas atualizações do sistema</p></div><button className="text-button">Histórico →</button></div><div className="timeline"><div><span className="timeline-icon green-bg">✓</span><p><b>Voo 2847</b> concluído com sucesso<small>Há 12 minutos · GRU → REC</small></p></div><div><span className="timeline-icon orange-bg">!</span><p><b>Aeronave PT-XZA</b> enviada para manutenção<small>Há 38 minutos · Hangar 02</small></p></div><div><span className="timeline-icon blue-bg">◉</span><p><b>Check-in encerrado</b> para o voo 3190<small>Há 1 hora · 182 passageiros</small></p></div></div></article>
          </section>

          </>}
          {active === 'Passageiros' && selectedPassenger && <PassengerProfile passenger={selectedPassenger[0]} onBack={() => setSelectedPassenger(null)} />}
          {active === 'Passageiros' && !selectedPassenger && <section className="panel feature-view"><div className="panel-heading"><div><h2>Passageiros</h2><p>Pesquise por nome ou código e selecione um passageiro para ver todos os dados.</p></div><span className="endpoint">findPassenger</span></div><form onSubmit={submit}><div className="form-grid"><label>Código do passageiro<input value={passengerCode} onChange={(event) => setPassengerCode(event.target.value)} placeholder="" /></label><label>Nome do passageiro<input value={passengerName} onChange={(event) => setPassengerName(event.target.value)} placeholder="" /></label></div><div className="form-footer"><span className="selected-hint"><Icon>◉</Icon> Preencha um ou ambos os campos <small>· A busca considera código ou nome</small></span><button className="primary-button" disabled={loading}>{loading ? 'Consultando…' : 'Buscar passageiros  →'}</button></div></form>{error && <div className="message error">⚠ {error}</div>}{passengers.length > 0 && <div className="passenger-results"><div className="results-heading"><div><b>Passageiros encontrados</b><small>{passengers.length} resultado{passengers.length === 1 ? '' : 's'}</small></div><span className="endpoint">getPassengerInfo</span></div>{passengers.map((passenger, index) => <button className="passenger-option" key={`${String(passenger.cod_passageiro)}-${index}`} onClick={() => selectPassenger(passenger)} disabled={loadingDetails}><span className="passenger-avatar">◉</span><span><b>{String(passenger.nome || 'Passageiro sem nome')}</b><small>Código {String(passenger.cod_passageiro ?? '—')} · {String(passenger.nacionalidade ?? 'Nacionalidade não informada')}</small></span><span className="arrow">{loadingDetails ? '…' : '→'}</span></button>)}</div>}{passengers.length === 0 && !loading && !error && <p className="empty-result">{hasSearched ? 'Nenhum passageiro encontrado.' : 'Digite um nome ou código para buscar passageiros.'}</p>}</section>}
          {(active === 'Voos' || active === 'Frota') && <section className="panel feature-view empty-view"><div className="panel-heading"><div><h2>{active}</h2><p>Área de {active.toLowerCase()} da operação.</p></div></div><p className="muted">Esta funcionalidade estará disponível aqui quando a consulta correspondente for adicionada ao backend.</p></section>}
        </div>
      </main>
    </div>
  );
}
