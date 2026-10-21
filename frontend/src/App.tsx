import { FormEvent, useEffect, useState } from 'react';

type QueryResponse = { message?: string; data?: unknown };

const presets = [
  { title: 'Buscar usuário', query: 'getUser', parameters: ['Maria da Silva'], icon: '◉' },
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

export default function App() {
  const [active, setActive] = useState('Visão geral');
  const [health, setHealth] = useState<'checking' | 'online' | 'offline'>('checking');
  const [query, setQuery] = useState('getUser');
  const [parameters, setParameters] = useState('["Maria da Silva"]');
  const [result, setResult] = useState<QueryResponse | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    callApi('/api/health')
      .then(() => setHealth('online'))
      .catch(() => setHealth('offline'));
  }, []);

  function applyPreset(preset: typeof presets[number]) {
    setActive('Consultas');
    setQuery(preset.query);
    setParameters(JSON.stringify(preset.parameters, null, 2));
    setResult(null);
    setError('');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const parsedParameters = JSON.parse(parameters || '[]');
      if (!Array.isArray(parsedParameters)) {
        throw new Error('Os parâmetros devem ser um array JSON.');
      }
      const body = {
        query: query.trim(),
        parameters: parsedParameters,
      };
      setResult(await callApi('/api/query', { method: 'POST', body: JSON.stringify(body) }));
    } catch (requestError) {
      setError(requestError instanceof SyntaxError ? 'Confira se os campos JSON estão válidos.' : requestError instanceof Error ? requestError.message : 'Não foi possível completar a consulta.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">✦</span><span>sky<span>ops</span></span></div>
        <div className="workspace-label">CENTRO DE OPERAÇÕES</div>
        <nav>
          {['Visão geral', 'Consultas', 'Voos', 'Frota', 'Passageiros'].map((item, index) => (
            <button className={active === item ? 'nav-item active' : 'nav-item'} onClick={() => setActive(item)} key={item}>
              <Icon>{['⌂', '⌕', '✈', '◈', '◉'][index]}</Icon>{item}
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
          <section className="page-heading"><div><p className="eyebrow">TERÇA-FEIRA, 20 DE OUTUBRO</p><h1>Bom dia, equipe <span>✦</span></h1><p className="muted">Acompanhe e gerencie as operações da sua companhia.</p></div><button className="primary-button" onClick={() => { setActive('Consultas'); document.getElementById('query-builder')?.scrollIntoView({ behavior: 'smooth' }); }}>＋ Nova consulta</button></section>

          <section className="metric-grid">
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
            <article className="panel"><div className="panel-heading"><div><h2>Consultas rápidas</h2><p>Acesse os arquivos SQL cadastrados</p></div><button className="text-button" onClick={() => setActive('Consultas')}>Ver todas →</button></div><div className="quick-list">{presets.map((preset, index) => <button className="quick-item" key={preset.title} onClick={() => applyPreset(preset)}><span className={`quick-icon q${index}`}>{preset.icon}</span><span><b>{preset.title}</b><small>Consulta {preset.query}</small></span><span className="arrow">→</span></button>)}</div></article>
            <article className="panel"><div className="panel-heading"><div><h2>Atividade recente</h2><p>Últimas atualizações do sistema</p></div><button className="text-button">Histórico →</button></div><div className="timeline"><div><span className="timeline-icon green-bg">✓</span><p><b>Voo 2847</b> concluído com sucesso<small>Há 12 minutos · GRU → REC</small></p></div><div><span className="timeline-icon orange-bg">!</span><p><b>Aeronave PT-XZA</b> enviada para manutenção<small>Há 38 minutos · Hangar 02</small></p></div><div><span className="timeline-icon blue-bg">◉</span><p><b>Check-in encerrado</b> para o voo 3190<small>Há 1 hora · 182 passageiros</small></p></div></div></article>
          </section>

          <section className="panel query-panel" id="query-builder"><div className="panel-heading"><div><h2>Executar consulta</h2><p>Escolha um arquivo SQL cadastrado e informe seus parâmetros.</p></div><span className="endpoint">POST /api/query</span></div><form onSubmit={submit}><div className="form-grid"><label>Consulta<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="getUser" required /></label><label className="wide">Parâmetros <span>(array JSON, na ordem dos ?)</span><textarea value={parameters} onChange={(event) => setParameters(event.target.value)} rows={4} placeholder='["Maria da Silva"]' /></label></div><div className="form-footer"><span className="selected-hint"><Icon>⌕</Icon> Consultando <b>{query || 'nenhuma consulta'}</b> <small>· SQL controlado pelo backend</small></span><button className="primary-button" disabled={loading}>{loading ? 'Enviando…' : 'Executar consulta  →'}</button></div></form>{error && <div className="message error">⚠ {error}</div>}{result && <div className="result"><div><b>{result.message || 'Resposta do backend'}</b><small>Consulta processada com sucesso</small></div><code>{result.data === undefined ? 'Sem dados retornados.' : JSON.stringify(result.data, null, 2)}</code></div>}</section>
        </div>
      </main>
    </div>
  );
}
