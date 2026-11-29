import { statusLabel } from '../format';

export type Seat = {
  assento: string;
  fileira: number;
  letra: string;
  cod_passageiro: number | null;
  nome: string | null;
  status: string | null;
  ocupado: boolean;
};

type SeatMapProps = {
  seats: Seat[];
  /** Seat highlighted as selected. */
  selected?: string;
  /** When set, free seats (and `allowSeat`) can be clicked. */
  onSelect?: (seat: string) => void;
  /** Called when any seat is clicked, including occupied seats. */
  onSeatClick?: (seat: Seat) => void;
  /** An occupied seat that may still be chosen (the passenger's own seat). */
  allowSeat?: string;
};

const LEFT = ['A', 'B', 'C'];
const RIGHT = ['D', 'E', 'F'];

/** Seat grid with 6 columns (A–F) and the aisle between C and D. */
export default function SeatMap({ seats, selected, onSelect, onSeatClick, allowSeat }: SeatMapProps) {
  const rows = new Map<number, Map<string, Seat>>();
  for (const seat of seats) {
    const letter = seat.letra.trim();
    if (!rows.has(seat.fileira)) rows.set(seat.fileira, new Map());
    rows.get(seat.fileira)!.set(letter, seat);
  }

  function renderSeat(row: Map<string, Seat>, letter: string) {
    const seat = row.get(letter);
    if (!seat) return <span className="seat placeholder" key={letter} />;
    const selectable = Boolean(onSelect) && (!seat.ocupado || seat.assento === allowSeat);
    const clickable = selectable || Boolean(onSeatClick);
    const classes = ['seat', seat.ocupado ? `taken ${seat.status ?? ''}` : 'free', selected === seat.assento ? 'selected' : '', clickable ? 'selectable' : '']
      .join(' ').replace(/\s+/g, ' ').trim();
    const title = seat.ocupado
      ? `${seat.assento} · ${seat.nome ?? 'Passageiro'} (${statusLabel(seat.status)})`
      : `${seat.assento} · livre`;
    return (
      <button
        type="button"
        key={letter}
        className={classes}
        title={title}
        aria-label={title}
        aria-pressed={selected === seat.assento}
        disabled={!clickable}
        onClick={clickable ? () => {
          if (selectable) onSelect?.(seat.assento);
          onSeatClick?.(seat);
        } : undefined}
      >
        {letter}
      </button>
    );
  }

  return (
    <div className="seat-map">
      <div className="seat-legend">
        <span><i className="seat free" /> Livre</span>
        <span><i className="seat taken comprado" /> Comprado</span>
        <span><i className="seat taken realizou_checkin" /> Check-in</span>
        <span><i className="seat taken embarcou" /> Embarcou</span>
        <span><i className="seat taken no_show" /> No-show</span>
      </div>
      <div className="seat-grid">
        <div className="seat-row seat-header">
          <span className="row-number" />
          {LEFT.map((letter) => <span className="seat-label" key={letter}>{letter}</span>)}
          <span className="aisle" />
          {RIGHT.map((letter) => <span className="seat-label" key={letter}>{letter}</span>)}
        </div>
        {[...rows.entries()].sort(([a], [b]) => a - b).map(([number, row]) => (
          <div className="seat-row" key={number}>
            <span className="row-number">{String(number).padStart(2, '0')}</span>
            {LEFT.map((letter) => renderSeat(row, letter))}
            <span className="aisle" />
            {RIGHT.map((letter) => renderSeat(row, letter))}
          </div>
        ))}
      </div>
    </div>
  );
}
