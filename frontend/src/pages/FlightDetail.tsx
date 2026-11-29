import { useCallback, useState, type ReactNode } from 'react';
import { runQuery } from '../api';
import BoardingPass, { type BoardingPassData } from '../components/BoardingPass';
import ConfirmDialog from '../components/ConfirmDialog';
import DataTable, { type Column } from '../components/DataTable';
import { EmptyState, ErrorMessage, Loading, SuccessMessage } from '../components/Feedback';
import Receipt, { type BaggageReceipt } from '../components/Receipt';
import SeatMap, { type Seat } from '../components/SeatMap';
import StatusBadge from '../components/StatusBadge';
import {
  formatCpf, formatDateTime, formatMinutes, formatNumber, formatPercent, formatShortDateTime, formatWeight,
} from '../format';
import { useQuery } from '../hooks';
import type { FlightKey, Navigate } from '../navigation';
import type { FlightInfo, FlightOccupancy, FlightPassenger, FlightStatusRecord } from '../types';
import AddPassengerDialog from './AddPassengerDialog';
import BaggageDialog from './BaggageDialog';
import CheckInDialog from './CheckInDialog';
import FlightActions from './FlightActions';

type FlightDetailProps = {
  flight: FlightKey;
  navigate: Navigate;
  onBack: () => void;
};

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div className="fact"><span>{label}</span><strong>{children}</strong></div>;
}

function OccupancyTiles({ occupancy }: { occupancy: FlightOccupancy }) {
  return <>
    <div className="occupancy-bar" title={`${formatPercent(occupancy.taxa_ocupacao_pct)} de ocupação`}>
      <span style={{ width: `${Math.min(100, Number(occupancy.taxa_ocupacao_pct))}%` }} />
    </div>
    <div className="stat-tiles">
      <div><span>Ocupados</span><b>{occupancy.assentos_ocupados}<small> / {occupancy.qtd_assentos}</small></b></div>
      <div><span>Livres</span><b>{occupancy.assentos_livres}</b></div>
      <div><span>Ocupação</span><b>{formatPercent(occupancy.taxa_ocupacao_pct)}</b></div>
      <div><span>Com check-in</span><b>{occupancy.com_checkin}</b></div>
      <div><span>Embarcados</span><b>{occupancy.embarcados}</b></div>
      <div><span>No-show</span><b>{occupancy.no_show}</b></div>
    </div>
  </>;
}

export default function FlightDetail({ flight, navigate, onBack }: FlightDetailProps) {
  const params = [flight.cod_voo, flight.datahora_estimado_partida];
  const header = useQuery<FlightInfo>('getFlight', params);
  const history = useQuery<FlightStatusRecord>('getFlightStatusHistory', params);
  const occupancy = useQuery<FlightOccupancy>('getFlightOccupancy', params);
  const seatMap = useQuery<Seat>('getFlightSeatMap', params);
  const passengers = useQuery<FlightPassenger>('getFlightPassengers', params);
  const info = header.data[0];
  const [notice, setNotice] = useState('');
  const [checkInFor, setCheckInFor] = useState<FlightPassenger | null>(null);
  const [boardingPass, setBoardingPass] = useState<BoardingPassData | null>(null);
  const [baggageFor, setBaggageFor] = useState<FlightPassenger | null>(null);
  const [receipt, setReceipt] = useState<BaggageReceipt | null>(null);
  const [boardFor, setBoardFor] = useState<FlightPassenger | null>(null);
  const [addPassengerOpen, setAddPassengerOpen] = useState(false);
  const [seatChangeFor, setSeatChangeFor] = useState<FlightPassenger | null>(null);
  const [seatChange, setSeatChange] = useState('');
  const [selectedSeat, setSelectedSeat] = useState<string | null>(null);
  const [boardingPassError, setBoardingPassError] = useState('');
  const selectedSeatData = seatMap.data.find((seat) => seat.assento === selectedSeat);
  const selectedPassenger = selectedSeatData?.cod_passageiro == null
    ? undefined
    : passengers.data.find((passenger) => passenger.cod_passageiro === selectedSeatData.cod_passageiro);
  /** Check-in, boarding and baggage are only possible before departure. */
  const open = Boolean(info && ['programado', 'atrasado'].includes(info.status_atual ?? 'programado') && !info.datahora_partida);

  /** Reloads every panel; used after write operations. */
  const reloadAll = useCallback(() => {
    header.reload();
    history.reload();
    occupancy.reload();
    seatMap.reload();
    passengers.reload();
  }, [header.reload, history.reload, occupancy.reload, seatMap.reload, passengers.reload]);

  function passengerActions(passenger: FlightPassenger) {
    return <span className="row-actions">
      <button
        type="button"
        className="small-button"
        onClick={async () => {
          setBoardingPassError('');
          try {
            const [pass] = await runQuery<BoardingPassData>('getBoardingPass', [
              passenger.cod_passageiro,
              flight.cod_voo,
              flight.datahora_estimado_partida,
            ]);
            if (!pass) {
              setBoardingPassError(`O cartão de embarque de ${passenger.nome} só fica disponível após o check-in.`);
              return;
            }
            setBoardingPass(pass);
          } catch (requestError) {
            setBoardingPassError(requestError instanceof Error ? requestError.message : 'Não foi possível carregar o cartão de embarque.');
          }
        }}
      >Imprimir cartão</button>
      <button type="button" className="small-button" onClick={() => setBaggageFor(passenger)}>Despachar bagagem</button>
      {open && passenger.status !== 'cancelado' && passenger.status !== 'no_show' && (
        <button type="button" className="small-button" onClick={() => {
          setSeatChangeFor(passenger);
          setSeatChange(passenger.assento ?? '');
        }}>Mudar assento</button>
      )}
      {open && passenger.status === 'comprado' && (
        <button type="button" className="small-button" onClick={() => setCheckInFor(passenger)}>Check-in</button>
      )}
      {open && passenger.status === 'realizou_checkin' && <>
        <button type="button" className="small-button" onClick={() => setBoardFor(passenger)}>Embarcar</button>
      </>}
    </span>;
  }

  const passengerColumns: Column<FlightPassenger>[] = [
    { key: 'assento', header: 'Assento', render: (passenger) => <b>{passenger.assento ?? '—'}</b> },
    {
      key: 'nome',
      header: 'Passageiro',
      render: (passenger) => <>
        <button type="button" className="link-button" onClick={() => navigate({ page: 'passengers', passenger: passenger.cod_passageiro })}>{passenger.nome}</button>
        <small className="cell-note">Código {passenger.cod_passageiro} · {passenger.nacionalidade}</small>
      </>,
    },
    { key: 'cpf', header: 'CPF', render: (passenger) => formatCpf(passenger.cpf) },
    { key: 'status', header: 'Status', render: (passenger) => <StatusBadge status={passenger.status} /> },
    { key: 'datahora_checkin', header: 'Check-in', render: (passenger) => formatShortDateTime(passenger.datahora_checkin) },
    {
      key: 'bagagens',
      header: 'Bagagens',
      align: 'right',
      render: (passenger) => (passenger.qtd_bagagens > 0 ? `${passenger.qtd_bagagens} · ${formatWeight(passenger.peso_bagagens)}` : '—'),
    },
    { key: 'acoes', header: '', align: 'right', render: passengerActions },
  ];

  return <div className="detail-page">
    <button className="back-button" onClick={onBack}>← Voltar para a lista de voos</button>
    <ErrorMessage message={header.error} />
    {notice && <SuccessMessage>{notice}</SuccessMessage>}
    {!info && header.loading && <Loading />}
    {!info && !header.loading && !header.error && <EmptyState>Voo não encontrado.</EmptyState>}
    {info && <>
      <section className="detail-hero">
        <div>
          <p className="eyebrow">VOO {info.cod_voo} · {formatDateTime(info.datahora_estimado_partida)}</p>
          <h2>{info.cod_aeroporto_origem} → {info.cod_aeroporto_destino}</h2>
          <p className="muted">{info.nome_origem} ({info.cidade_origem}) → {info.nome_destino} ({info.cidade_destino})</p>
        </div>
        <div className="hero-status">
          <StatusBadge status={info.status_atual} />
          {info.descricao_status && <small>{info.descricao_status}</small>}
        </div>
      </section>

      <section className="facts-grid">
        <Fact label="Partida prevista">{formatDateTime(info.datahora_estimado_partida)}</Fact>
        <Fact label="Partida real">{formatDateTime(info.datahora_partida)}</Fact>
        <Fact label="Chegada prevista">{formatDateTime(info.datahora_estimado_chegada)}</Fact>
        <Fact label="Chegada real">{formatDateTime(info.datahora_chegada)}</Fact>
        <Fact label="Embarque">{formatDateTime(info.datahora_embarque)}</Fact>
        <Fact label="Aeronave">
          <button type="button" className="link-button" onClick={() => navigate({ page: 'fleet', aircraft: info.cod_aeronave })}>{info.cod_aeronave}</button> · {info.modelo_aeronave}
        </Fact>
        <Fact label="Distância">{info.distancia_km == null ? '—' : `${formatNumber(info.distancia_km)} km`}</Fact>
        <Fact label="Atraso na partida">{info.atraso_partida_min == null ? '—' : formatMinutes(info.atraso_partida_min)}</Fact>
      </section>

      <FlightActions
        flight={flight}
        info={info}
        onChanged={(message) => {
          setNotice(message);
          reloadAll();
        }}
      />

      <div className={`detail-grid${selectedSeatData ? ' has-selected-seat' : ''}`}>
        <section className="panel seat-map-panel">
          <div className="panel-heading"><div><h2>Ocupação e assentos</h2><p>{info.qtd_assentos} assentos · 6 por fileira (A–F)</p></div><span className="endpoint">getFlightSeatMap</span></div>
          <ErrorMessage message={occupancy.error || seatMap.error} />
          {occupancy.data[0] && <OccupancyTiles occupancy={occupancy.data[0]} />}
          {seatMap.loading && seatMap.data.length === 0 ? <Loading /> : <SeatMap
            seats={seatMap.data}
            selected={selectedSeat ?? undefined}
            onSeatClick={(seat) => setSelectedSeat(seat.assento)}
          />}
        </section>
        <section className="panel">
          <div className="panel-heading"><div><h2>Histórico de status</h2><p>Registros de status_voo em ordem cronológica</p></div></div>
          <ErrorMessage message={history.error} />
          {history.data.length === 0 && !history.loading && <EmptyState>Nenhum registro de status.</EmptyState>}
          <ol className="status-history">
            {history.data.map((record) => (
              <li key={record.cod_status_voo}>
                <StatusBadge status={record.status} />
                <div><b>{formatDateTime(record.datahora)}</b>{record.descricao && <small>{record.descricao}</small>}</div>
              </li>
            ))}
          </ol>
        </section>
        {selectedSeatData && <section className="panel selected-seat-panel" aria-live="polite">
          <div className="panel-heading">
            <div>
              <h2>{selectedPassenger?.nome ?? 'Detalhes do assento'}</h2>
              <p>Assento {selectedSeatData.assento}{selectedPassenger ? ` · Código ${selectedPassenger.cod_passageiro}` : ''}</p>
            </div>
            {selectedPassenger && <StatusBadge status={selectedPassenger.status} />}
          </div>
          {selectedPassenger ? <>
            <div className="profile-fields">
              <div className="profile-field"><span>CPF</span><strong>{formatCpf(selectedPassenger.cpf)}</strong></div>
              <div className="profile-field"><span>Nacionalidade</span><strong>{selectedPassenger.nacionalidade}</strong></div>
              <div className="profile-field"><span>Check-in</span><strong>{formatShortDateTime(selectedPassenger.datahora_checkin)}</strong></div>
              <div className="profile-field"><span>Bagagens</span><strong>{selectedPassenger.qtd_bagagens > 0 ? `${selectedPassenger.qtd_bagagens} · ${formatWeight(selectedPassenger.peso_bagagens)}` : 'Nenhuma'}</strong></div>
            </div>
            {open && selectedPassenger.status === 'realizou_checkin' && (
              <button type="button" className="primary-button seat-board-button" onClick={() => setBoardFor(selectedPassenger)}>
                Embarcar passageiro
              </button>
            )}
          </> : <p className="empty-result">{selectedSeatData.ocupado
            ? (passengers.loading ? 'Carregando informações do passageiro…' : 'Não foi possível encontrar os dados da reserva.')
            : 'Este assento está livre.'}</p>}
        </section>}
      </div>

      <section className="panel">
        <div className="panel-heading">
          <div><h2>Passageiros</h2><p>{passengers.data.length} reserva{passengers.data.length === 1 ? '' : 's'} neste voo</p></div>
          <div>
            <span className="endpoint">getFlightPassengers</span>
            {open && <button type="button" className="primary-button" onClick={() => setAddPassengerOpen(true)}>＋ Adicionar passageiro</button>}
          </div>
        </div>
        <ErrorMessage message={passengers.error} />
        <ErrorMessage message={boardingPassError} />
        <DataTable
          columns={passengerColumns}
          rows={passengers.data}
          rowKey={(passenger) => String(passenger.cod_passageiro)}
          loading={passengers.loading}
          empty="Nenhum passageiro neste voo."
          rowClassName={(passenger) => (passenger.status === 'cancelado' ? 'muted-row' : '')}
        />
      </section>
    </>}

    {addPassengerOpen && <AddPassengerDialog
      flight={flight}
      onClose={() => setAddPassengerOpen(false)}
      onAdded={(passenger) => {
        setAddPassengerOpen(false);
        setNotice(`${passenger.nome} adicionado ao voo ${flight.cod_voo}.`);
        reloadAll();
      }}
    />}
    {checkInFor && <CheckInDialog
      flight={flight}
      passenger={checkInFor}
      seats={seatMap.data}
      onClose={() => setCheckInFor(null)}
      onDone={(pass) => {
        setCheckInFor(null);
        setBoardingPass(pass);
        setNotice(`Check-in de ${pass.nome} realizado no assento ${pass.assento}.`);
        reloadAll();
      }}
    />}
    {seatChangeFor && <ConfirmDialog
      title={`Mudar assento — ${seatChangeFor.nome}`}
      confirmLabel="Confirmar mudança"
      onClose={() => setSeatChangeFor(null)}
      onConfirm={async () => {
        if (!seatChange.trim()) throw new Error('Selecione ou informe um assento.');
        await runQuery('changePassengerSeat', [
          seatChangeFor.cod_passageiro,
          flight.cod_voo,
          flight.datahora_estimado_partida,
          seatChange.trim(),
        ]);
        setNotice(`Assento de ${seatChangeFor.nome} alterado para ${seatChange.trim().toUpperCase()}.`);
        setSeatChangeFor(null);
        reloadAll();
      }}
      disabled={!seatChange.trim()}
      wide
    >
      <p>Assento atual: <b>{seatChangeFor.assento ?? 'nenhum'}</b>. Selecione um assento livre no mapa.</p>
      <div className="form-grid">
        <label>Assento
          <input value={seatChange} onChange={(event) => setSeatChange(event.target.value)} placeholder="Ex.: 08A" maxLength={4} />
        </label>
      </div>
      <SeatMap
        seats={seatMap.data}
        selected={seatChange.trim().toUpperCase()}
        onSelect={setSeatChange}
        allowSeat={seatChangeFor.assento ?? undefined}
      />
      {seatMap.error && <ErrorMessage message={seatMap.error} />}
    </ConfirmDialog>}
    {boardingPass && <BoardingPass pass={boardingPass} onClose={() => setBoardingPass(null)} />}
    {baggageFor && <BaggageDialog
      flight={flight}
      passenger={baggageFor}
      onClose={() => setBaggageFor(null)}
      onDone={(dispatched) => {
        setBaggageFor(null);
        setReceipt(dispatched);
        setNotice(`Bagagem ${dispatched.etiqueta} despachada para ${dispatched.nome}.`);
        reloadAll();
      }}
    />}
    {receipt && <Receipt receipt={receipt} onClose={() => setReceipt(null)} />}
    {boardFor && <ConfirmDialog
      title={`Embarcar ${boardFor.nome}`}
      confirmLabel="Confirmar embarque"
      onClose={() => setBoardFor(null)}
      onConfirm={async () => {
        await runQuery('boardPassenger', [boardFor.cod_passageiro, flight.cod_voo, flight.datahora_estimado_partida]);
        setNotice(`${boardFor.nome} embarcou (assento ${boardFor.assento ?? '—'}).`);
        setBoardFor(null);
        reloadAll();
      }}
    >
      <p>Confirma o embarque do passageiro {boardFor.cod_passageiro} no assento <b>{boardFor.assento ?? '—'}</b>?</p>
    </ConfirmDialog>}
  </div>;
}
