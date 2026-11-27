import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { checkHealth } from './api';
import { longDate, todayISO } from './format';
import type { Navigate, PageId, PageProps, Route } from './navigation';
import Airports from './pages/Airports';
import Flights from './pages/Flights';
import Overview from './pages/Overview';
import Passengers from './pages/Passengers';

type NavItem = {
  id: PageId;
  label: string;
  icon: string;
  description: string;
  component: ComponentType<PageProps>;
};

function ComingSoon({ route }: PageProps) {
  const item = NAV_ITEMS.find((navItem) => navItem.id === route.page);
  return <section className="panel feature-view empty-view">
    <div className="panel-heading"><div><h2>{item?.label}</h2><p>Área de {item?.label.toLowerCase()} da operação.</p></div></div>
    <p className="muted">Esta funcionalidade estará disponível aqui quando a consulta correspondente for adicionada ao backend.</p>
  </section>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Visão geral', icon: '⌂', description: 'Acompanhe e gerencie as operações da sua companhia.', component: Overview },
  { id: 'flights', label: 'Voos', icon: '✈', description: 'Consulte e opere os voos programados.', component: Flights },
  { id: 'airports', label: 'Aeroportos', icon: '⌖', description: 'Painel de partidas e chegadas por aeroporto.', component: Airports },
  { id: 'fleet', label: 'Frota', icon: '◈', description: 'Disponibilidade, manutenção e histórico das aeronaves.', component: ComingSoon },
  { id: 'passengers', label: 'Passageiros', icon: '◉', description: 'Pesquise passageiros e seus históricos de voo.', component: Passengers },
];

const OPERATION_DATE_KEY = 'skyops.operationDate';

function initialOperationDate(): string {
  try {
    const saved = window.localStorage.getItem(OPERATION_DATE_KEY);
    if (saved && /^\d{4}-\d{2}-\d{2}$/.test(saved)) return saved;
  } catch {
    // Storage may be unavailable (private window); fall back to today.
  }
  return todayISO();
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia, equipe';
  if (hour < 18) return 'Boa tarde, equipe';
  return 'Boa noite, equipe';
}

export default function App() {
  const [route, setRoute] = useState<Route>({ page: 'overview' });
  const [health, setHealth] = useState<'checking' | 'online' | 'offline'>('checking');
  const [operationDate, setOperationDate] = useState(initialOperationDate);
  const today = todayISO();

  useEffect(() => {
    checkHealth().then((online) => setHealth(online ? 'online' : 'offline'));
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(OPERATION_DATE_KEY, operationDate);
    } catch {
      // Remembering the date is only a convenience.
    }
  }, [operationDate]);

  const navigate: Navigate = useCallback((next) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const active = NAV_ITEMS.find((item) => item.id === route.page) ?? NAV_ITEMS[0];
  const Page = active.component;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">✦</span><span>sky<span>ops</span></span></div>
        <div className="workspace-label">CENTRO DE OPERAÇÕES</div>
        <nav>
          {NAV_ITEMS.map((item) => (
            <button className={active.id === item.id ? 'nav-item active' : 'nav-item'} onClick={() => navigate({ page: item.id })} key={item.id}>
              <span className="icon" aria-hidden="true">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="api-state"><span className={`status-dot ${health}`} /> API backend <strong>{health === 'online' ? 'online' : health === 'checking' ? 'verificando' : 'offline'}</strong></div>
          <div className="user"><span className="avatar">AO</span><span><b>Admin operações</b><small>SkyOps Brasil</small></span></div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div><span className="breadcrumb">Operações / </span><b>{active.label}</b></div>
          <div className="top-actions">
            <span className="date">Hoje: {longDate(today)}</span>
            <label className="operation-date">
              Data de operação
              <input type="date" value={operationDate} onChange={(event) => setOperationDate(event.target.value || today)} />
            </label>
            {operationDate !== today && <button className="text-button" onClick={() => setOperationDate(today)}>Hoje</button>}
          </div>
        </header>
        <div className="content">
          <section className="page-heading">
            <div>
              <p className="eyebrow">{longDate(operationDate).toUpperCase()}</p>
              <h1>{active.id === 'overview' ? greeting() : active.label} <span>✦</span></h1>
              <p className="muted">{active.description}</p>
            </div>
            {active.id !== 'passengers' && <button className="primary-button" onClick={() => navigate({ page: 'passengers' })}>＋ Consultar passageiros</button>}
          </section>
          <Page route={route} navigate={navigate} operationDate={operationDate} />
        </div>
      </main>
    </div>
  );
}
