/**
 * Cuadrícula de la Planilla 90 nueva: SECUENCIA (P.F | A | B) + JUEGO (r, r+30, r+60)
 * + columnas por multiplicador (SOLO, DOBLE, TRIPLE, CUARTA, QUINTA).
 *
 * Se usa en dos lugares:
 *  - En la planilla en vivo (con clics y casillas para escribir).
 *  - En la galería / panel admin, solo para ver una partida guardada.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { BingoSheetData, CustomSequenceEntry } from '../../types';
import {
  PLANILLA90_ROWS,
  getMultiplierLabel,
  getRowNumbers,
  type Planilla90WinningRows,
} from '../../utils/planilla90Rules';
import { PAID_CELL_BG, getPaidCellTextColor } from './planilla90Colors';

export type Planilla90SeqField = 'pf' | 'ambo' | 'bingo';

interface Planilla90GridProps {
  sheet: BingoSheetData;
  drawnNumbers: Set<number>;
  winningRows: Planilla90WinningRows;
  /** true: las filas se estiran para llenar todo el alto disponible (planilla en vivo). */
  fill?: boolean;
  activeSeqSlot?: number;
  onCellClick?: (columnIndex: number, rowIndex: number) => void;
  onHeaderClick?: (columnIndex: number) => void;
  onSeqChange?: (slot: number, field: Planilla90SeqField, value: string) => void;
  /** Tocar un número de JUEGO para subrayarlo (o quitarle la marca) */
  onNumberClick?: (num: number) => void;
  /** Botoncito para desmarcar todos los números de JUEGO */
  onClearMarks?: () => void;
}

/** Filas que se ven en la SECUENCIA (más altas que las de la planilla para que las bolas se lean bien). */
const SEQ_VISIBLE_ROWS = 20;

const SEQ_FIELDS: { field: Planilla90SeqField; label: string; enabledKey: 'pfEnabled' | 'amboEnabled' | 'bingoEnabled' }[] = [
  { field: 'pf', label: 'P.F', enabledKey: 'pfEnabled' },
  { field: 'ambo', label: 'A', enabledKey: 'amboEnabled' },
  { field: 'bingo', label: 'B', enabledKey: 'bingoEnabled' },
];

function fmtMoney(v: number | undefined): string {
  const n = Number(v) || 0;
  return Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`;
}

export const Planilla90Grid: React.FC<Planilla90GridProps> = ({
  sheet,
  drawnNumbers,
  winningRows,
  fill = false,
  activeSeqSlot,
  onCellClick,
  onHeaderClick,
  onSeqChange,
  onNumberClick,
  onClearMarks,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [rowPx, setRowPx] = useState<number>(fill ? 24 : 22);
  const [totalPx, setTotalPx] = useState<number>(0);
  const seqBodyRef = useRef<HTMLDivElement | null>(null);
  const [seqRowPx, setSeqRowPx] = useState<number>(fill ? 36 : 33);

  // Mide el alto real de cada fila para que números y nombres usen el tamaño más grande posible.
  // El encabezado toma su letra del alto TOTAL (no del de las filas): así no se empujan entre sí
  // y la planilla no "vibra" al quedar rebotando entre dos tamaños.
  useLayoutEffect(() => {
    if (!fill) return;
    const root = rootRef.current;
    const el = bodyRef.current;
    if (!root || !el) return;
    const seqEl = seqBodyRef.current;
    const measure = () => {
      const nextRow = Math.max(12, el.clientHeight / PLANILLA90_ROWS);
      const nextTotal = root.clientHeight;
      const nextSeq = Math.max(16, (seqEl ? seqEl.clientHeight : el.clientHeight) / SEQ_VISIBLE_ROWS);
      setRowPx((prev) => (Math.abs(prev - nextRow) < 0.05 ? prev : nextRow));
      setTotalPx((prev) => (prev === nextTotal ? prev : nextTotal));
      setSeqRowPx((prev) => (Math.abs(prev - nextSeq) < 0.05 ? prev : nextSeq));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    ro.observe(el);
    if (seqEl) ro.observe(seqEl);
    return () => ro.disconnect();
  }, [fill]);

  // Letra grande: casi todo el alto de la fila (máx. 46 px)
  const fontPx = Math.round(Math.min(46, Math.max(11, rowPx * 0.9)));
  // Letra del encabezado: sale del alto total de la planilla (unas 32,5 filas contando el encabezado)
  const headerFontPx =
    fill && totalPx > 0 ? Math.round(Math.min(46, Math.max(11, (totalPx / 32.5) * 0.9))) : fontPx;
  const activeSeq = SEQ_FIELDS.filter((f) => (f.enabledKey === 'bingoEnabled' ? sheet.bingoEnabled !== false : Boolean(sheet[f.enabledKey])));
  // SECUENCIA: 20 filas más altas, con números que llenan el alto del cuadrito (igual que en la 75).
  // Todos los números usan el mismo tamaño (un 6 no se ve más grande que un 14).
  const seqFontPx = Math.round(Math.min(72, Math.max(14, seqRowPx * 0.92)));
  const seqFieldPx = Math.max(1.5 * seqFontPx, 2.4 * fontPx);
  // Anchos en px (no en "em") para que encabezado y filas queden alineados aunque usen letra distinta
  const seqWidth = `${(Math.max(1, activeSeq.length) * seqFieldPx).toFixed(1)}px`;
  const gridCols = `${(7.8 * fontPx).toFixed(1)}px repeat(${sheet.columns.length}, minmax(0, 1fr))`;
  // Partidas de la secuencia que se ven: 1 a 20, o 11 a 30 (se mueve sola a la partida en curso)
  const maxStart = PLANILLA90_ROWS - SEQ_VISIBLE_ROWS;
  const startFor = (slot?: number) => (slot && slot > SEQ_VISIBLE_ROWS ? maxStart : 0);
  const [seqStart, setSeqStart] = useState<number>(() => startFor(activeSeqSlot));
  useEffect(() => {
    if (!activeSeqSlot) return;
    setSeqStart((cur) => (activeSeqSlot > cur && activeSeqSlot <= cur + SEQ_VISIBLE_ROWS ? cur : startFor(activeSeqSlot)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSeqSlot]);
  const entries = sheet.customSeqEntries || {};
  const marked = new Set(sheet.markedNumbers || []);
  const prizeOf = (field: Planilla90SeqField) =>
    field === 'pf' ? sheet.basePfPrize : field === 'ambo' ? sheet.baseAmboPrize : sheet.basePrize;

  const seqCols = { gridTemplateColumns: `repeat(${Math.max(1, activeSeq.length)}, 1fr)` };
  const seqSlots = Array.from({ length: SEQ_VISIBLE_ROWS }, (_, k) => seqStart + k + 1);

  return (
    <div
      ref={rootRef}
      className={`w-full border-[3px] border-black bg-white grid select-none ${fill ? 'h-full min-h-0' : ''}`}
      style={{
        fontSize: `${fontPx}px`,
        gridTemplateColumns: `${seqWidth} minmax(0, 1fr)`,
        gridTemplateRows: fill ? 'auto minmax(0, 1fr)' : 'auto auto',
      }}
    >
      {/* Encabezado de la SECUENCIA */}
      <div
        className="flex flex-col border-r-[3px] border-b-[3px] border-black bg-[#facc15] text-center"
        style={{ fontSize: `${headerFontPx}px` }}
      >
        <div className="relative font-black text-black leading-none py-[0.15em]" style={{ fontSize: '0.62em' }}>
          SECUENCIA
        </div>
        <div className="grid flex-1 border-t-2 border-black bg-[#581c87] text-white" style={seqCols}>
          {activeSeq.length === 0 && <span className="font-black" style={{ fontSize: '0.6em' }}>-</span>}
          {activeSeq.map((f) => (
            <span key={f.field} className="font-black leading-tight border-r last:border-r-0 border-purple-300 flex flex-col items-center justify-center" style={{ fontSize: '0.62em' }}>
              {f.label}
              <span className="block text-yellow-300" style={{ fontSize: '0.85em' }}>({fmtMoney(prizeOf(f.field))})</span>
            </span>
          ))}
        </div>
      </div>

      {/* Encabezados de JUEGO y columnas */}
      <div
        className="grid border-b-[3px] border-black bg-slate-100 text-center"
        style={{ gridTemplateColumns: gridCols, fontSize: `${headerFontPx}px` }}
      >
        <div className="relative flex items-center justify-center border-r-[3px] border-black bg-black text-white font-black tracking-wider" style={{ fontSize: '1em' }}>
          JUEGO
          {onClearMarks && marked.size > 0 && (
            <button
              type="button"
              onClick={onClearMarks}
              className="no-print absolute right-[2px] top-[2px] p-[2px] rounded bg-red-600 text-white leading-none cursor-pointer hover:bg-red-500 active:scale-95"
              title="Desmarcar todos los números de JUEGO"
            >
              <X style={{ width: `${Math.max(10, Math.round(fontPx * 0.55))}px`, height: `${Math.max(10, Math.round(fontPx * 0.55))}px` }} strokeWidth={4} />
            </button>
          )}
        </div>
        {sheet.columns.map((col, cIdx) => {
          const mult = Number(col.multiplier) || 1;
          const content = (
            <span className="font-black text-black leading-none whitespace-nowrap" style={{ fontSize: `min(1.3em, ${mult >= 4 ? 18 : 21}cqw)` }}>
              {getMultiplierLabel(mult)}
            </span>
          );
          const cls = `flex items-center justify-center py-[0.3em] border-r-2 last:border-r-0 border-black ${
            mult >= 2 ? 'bg-[#facc15]' : 'bg-white'
          } ${col.hasRedDividerRight ? '!border-r-[4px] !border-r-red-600' : ''}`;
          return onHeaderClick ? (
            <button
              key={col.id}
              type="button"
              onClick={() => onHeaderClick(cIdx)}
              className={`${cls} cursor-pointer hover:brightness-95 active:scale-[0.97]`}
              style={{ containerType: 'inline-size' }}
              title="Tocar para cambiar: SOLO, DOBLE, TRIPLE, CUARTA, QUINTA"
            >
              {content}
            </button>
          ) : (
            <div key={col.id} className={cls} style={{ containerType: 'inline-size' }}>
              {content}
            </div>
          );
        })}
      </div>

      {/* SECUENCIA: 20 filas (una casilla por partida), más altas que las de la planilla */}
      <div ref={seqBodyRef} className={`relative flex flex-col border-r-[3px] border-black bg-slate-50 ${fill ? 'min-h-0' : ''}`}>
        {seqSlots.map((slot) => {
          const entry: CustomSequenceEntry = entries[slot] || {};
          const isActiveSlot = activeSeqSlot === slot;
          return (
            <div
              key={slot}
              className={`relative grid border-b-2 last:border-b-0 border-black ${fill ? 'flex-1 min-h-0' : ''} ${
                isActiveSlot ? 'bg-amber-100 ring-2 ring-inset ring-amber-500' : ''
              }`}
              style={{ ...seqCols, gridTemplateRows: 'minmax(0, 1fr)', height: fill ? undefined : '33px' }}
              title={`Secuencia de la partida #${slot}`}
            >
              {/* Número de la partida, chiquito en la esquina */}
              <span
                className="pointer-events-none absolute left-[2px] top-[1px] z-10 font-black leading-none text-slate-400 tabular-nums"
                style={{ fontSize: `${Math.max(7, Math.round(fontPx * 0.32))}px` }}
              >
                {slot}
              </span>
              {activeSeq.length === 0 && <span />}
              {activeSeq.map((f) => {
                const raw = entry[f.field];
                const value = raw !== undefined && raw !== null && Number(raw) > 0 ? String(raw) : '';
                const numStyle: React.CSSProperties = {
                  // Un poco más grande que la base, sin cambiar el ancho de la secuencia
                  fontSize: `${Math.round(seqFontPx * 1.06)}px`,
                  fontWeight: 900,
                  lineHeight: 1,
                  WebkitTextStroke: '0.035em currentColor',
                  fontVariantNumeric: 'tabular-nums',
                  letterSpacing: '-0.02em',
                };
                return (
                  <div key={f.field} className="relative min-w-0 min-h-0 overflow-hidden border-r last:border-r-0 border-slate-400">
                    {onSeqChange ? (
                      <input
                        type="text"
                        inputMode="numeric"
                        value={value}
                        onChange={(e) => onSeqChange(slot, f.field, e.target.value)}
                        placeholder="-"
                        className="absolute inset-0 w-full h-full p-0 m-0 bg-transparent text-center text-black border-0 focus:outline-none focus:bg-yellow-100 placeholder:text-slate-300"
                        style={numStyle}
                        title={`Anotar bola de ${f.label} de la partida #${slot}`}
                      />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center text-black" style={numStyle}>
                        {value}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
        {/* Ver partidas 1-20 o 11-30 */}
        <button
          type="button"
          onClick={() => setSeqStart((cur) => (cur === 0 ? maxStart : 0))}
          className="no-print absolute right-0 bottom-0 z-20 px-[3px] rounded-tl bg-black/70 text-yellow-300 font-black leading-none cursor-pointer hover:bg-black"
          style={{ fontSize: `${Math.max(8, Math.round(fontPx * 0.38))}px` }}
          title={seqStart === 0 ? 'Ver las partidas 11 a 30 de la secuencia' : 'Ver las partidas 1 a 20 de la secuencia'}
        >
          {seqStart === 0 ? '▼ 11-30' : '▲ 1-20'}
        </button>
      </div>

      {/* Filas 1 a 30 */}
      <div ref={bodyRef} className={`flex flex-col ${fill ? 'min-h-0' : ''}`}>
        {Array.from({ length: PLANILLA90_ROWS }, (_, rIdx) => {
          const row = rIdx + 1;
          const isBingo = winningRows.bingoRow === row;
          const isAmbo = winningRows.amboRow === row;
          const isPf = winningRows.pfRow === row;
          const rowBg = isBingo ? 'bg-amber-300/60' : isAmbo ? 'bg-sky-200/70' : isPf ? 'bg-emerald-200/70' : '';

          return (
            <div
              key={row}
              className={`grid border-b-2 last:border-b-0 border-black ${fill ? 'flex-1 min-h-0' : ''}`}
              // La fila mide exacto su alto: las casillas con jugador ya no tapan la línea de abajo
              style={{ gridTemplateColumns: gridCols, gridTemplateRows: 'minmax(0, 1fr)', height: fill ? undefined : '22px' }}
            >
              {/* JUEGO: los tres números de la fila (los ya cantados en rojo) */}
              <div className={`flex items-center justify-around border-r-[3px] border-black font-black tabular-nums ${rowBg || 'bg-white'}`}>
                {getRowNumbers(row).map((n) => {
                  const drawn = drawnNumbers.has(n);
                  const isMarked = marked.has(n);
                  const cls = `leading-none rounded px-[0.1em] ${drawn ? 'text-white bg-red-600' : 'text-black'}`;
                  // Subrayado tipo marcador rojo medio transparente: el número se sigue viendo
                  const style: React.CSSProperties = {
                    fontSize: '1.15em',
                    fontWeight: 900,
                    WebkitTextStroke: '0.02em currentColor',
                    ...(isMarked && !drawn
                      ? { backgroundColor: 'rgba(239, 68, 68, 0.45)', boxShadow: 'inset 0 -0.18em 0 rgba(185, 28, 28, 0.75)' }
                      : {}),
                    ...(isMarked && drawn ? { boxShadow: '0 0 0 2px rgba(0,0,0,0.6)' } : {}),
                  };
                  return onNumberClick ? (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onNumberClick(n)}
                      className={`${cls} cursor-pointer hover:bg-red-200/60 active:scale-95`}
                      style={style}
                      title={isMarked ? `Quitar la marca del ${n}` : `Subrayar el ${n}`}
                    >
                      {n}
                    </button>
                  ) : (
                    <span key={n} className={cls} style={style}>
                      {n}
                    </span>
                  );
                })}
              </div>

              {/* Casillas de jugadores */}
              {sheet.columns.map((col, cIdx) => {
                const cell = col.cells[rIdx];
                const name = cell?.playerName || '';
                const hasPlayer = Boolean(cell?.playerId || cell?.playerName);
                const len = Math.max(3, name.length);
                // Línea de la fila ganadora: tonos más oscuros para que se vea bien
                const winRing = isBingo
                  ? 'inset 0 0 0 3px #991b1b'
                  : isAmbo
                  ? 'inset 0 0 0 3px #075985'
                  : isPf
                  ? 'inset 0 0 0 3px #065f46'
                  : undefined;
                const cls = `relative flex items-center justify-start overflow-hidden border-r-2 last:border-r-0 border-black ${
                  col.hasRedDividerRight ? '!border-r-[4px] !border-r-red-600' : ''
                } ${!hasPlayer ? rowBg : ''}`;
                // Jugador que ya pagó: sus casillas quedan con fondo amarillo
                const isPaidCell = hasPlayer && Boolean(cell?.isPaid);
                const style: React.CSSProperties = {
                  backgroundColor: hasPlayer ? (isPaidCell ? PAID_CELL_BG : cell?.color) : undefined,
                  boxShadow: winRing,
                  containerType: 'inline-size',
                };
                const nameColor = isPaidCell ? getPaidCellTextColor(cell?.color, cell?.textColor) : cell?.textColor || '#000';
                const label = hasPlayer ? (
                  <span
                    className="font-black uppercase leading-none whitespace-nowrap px-[0.1em] mx-auto"
                    style={{ color: nameColor, fontSize: `min(1.2em, ${Math.floor(200 / len)}cqw)`, fontWeight: 900 }}
                  >
                    {name}
                  </span>
                ) : (
                  // Casilla vacía: muestra su número de fila (1 al 30) para no confundirse.
                  // Desaparece al anotar un jugador y vuelve si se borra.
                  <span
                    className="pointer-events-none select-none mx-auto font-black leading-none tabular-nums text-neutral-900"
                    style={{ fontSize: 'min(0.85em, 50cqw)' }}
                  >
                    {row}
                  </span>
                );
                return onCellClick ? (
                  <button
                    key={`${col.id}_${row}`}
                    type="button"
                    onClick={() => onCellClick(cIdx, rIdx)}
                    className={`${cls} cursor-pointer ${hasPlayer ? '' : 'hover:bg-slate-100'}`}
                    style={style}
                    title={hasPlayer ? `${name}${cell?.isPaid ? ' (pagado)' : ' (pendiente de pago)'}` : 'Vacía: toca para asignar'}
                  >
                    {label}
                  </button>
                ) : (
                  <div key={`${col.id}_${row}`} className={cls} style={style}>
                    {label}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};
