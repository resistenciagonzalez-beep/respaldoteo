/**
 * Barra roja de ganadores de la Planilla 90: el mismo diseño grande que la de la Planilla 75
 * (filas ganadoras, jugadores con lo que ganó cada uno y el total), con los premios de la 90.
 */
import React, { useMemo } from 'react';
import { Trophy, X } from 'lucide-react';
import type { BingoSheetData } from '../../types';
import {
  getPlanilla90Players,
  getPlanilla90Prizes,
  getPlayerKey,
  type Planilla90WinningRows,
} from '../../utils/planilla90Rules';

interface Planilla90WinnersBannerProps {
  sheet: BingoSheetData;
  winningRows: Planilla90WinningRows;
  balls?: { pf?: number | string; ambo?: number | string; bingo?: number | string };
  onClose: () => void;
}

interface WinnerLine {
  key: string;
  name: string;
  color: string;
  total: number;
  types: string[];
}

const TYPE_LABEL: Record<'pf' | 'ambo' | 'bingo', string> = { pf: 'P.F', ambo: 'AMBO', bingo: 'BINGO' };

function money(v: number): string {
  return `$${(Math.round(v * 100) / 100).toFixed(2)}`;
}

export const Planilla90WinnersBanner: React.FC<Planilla90WinnersBannerProps> = ({ sheet, winningRows, balls, onClose }) => {
  const winners = useMemo<WinnerLine[]>(() => {
    const players = getPlanilla90Players(sheet);
    const byKey = new Map(players.map((p) => [getPlayerKey(p.id, p.name), p]));
    const map = new Map<string, WinnerLine>();
    getPlanilla90Prizes(sheet, winningRows).forEach((line) => {
      const p = byKey.get(line.playerKey);
      let w = map.get(line.playerKey);
      if (!w) {
        w = { key: line.playerKey, name: p?.name || line.playerKey, color: p?.color || '#f59e0b', total: 0, types: [] };
        map.set(line.playerKey, w);
      }
      w.total = Math.round((w.total + line.amount) * 100) / 100;
      const label = TYPE_LABEL[line.type];
      if (!w.types.includes(label)) w.types.push(label);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [sheet, winningRows]);

  const { pfRow, amboRow, bingoRow } = winningRows;
  if (pfRow === null && amboRow === null && bingoRow === null) return null;
  const grandTotal = winners.reduce((acc, w) => acc + w.total, 0);
  const ballText = (b?: number | string) => (b !== undefined && b !== null && Number(b) > 0 ? ` (${b})` : '');

  return (
    <div className="no-print mb-1 rounded-xl bg-red-900/95 border border-red-400/40 text-white shadow-sm flex flex-wrap items-center justify-between px-4 py-2.5 gap-3 text-[clamp(19px,2.8vh,32px)]">
      {/* Filas ganadoras */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="inline-flex items-center gap-1 font-black text-amber-300 uppercase tracking-tight">
          <Trophy className="w-[1.2em] h-[1.2em] text-amber-300" />
          <span>Filas:</span>
        </span>
        {pfRow !== null && (
          <span className="text-[0.9em] font-black uppercase px-1.5 rounded bg-emerald-500/30 text-emerald-100 border border-emerald-300/40">
            P.F #{pfRow}
            {ballText(balls?.pf)}
          </span>
        )}
        {amboRow !== null && (
          <span className="text-[0.9em] font-black uppercase px-1.5 rounded bg-sky-500/30 text-sky-100 border border-sky-300/40">
            Ambo #{amboRow}
            {ballText(balls?.ambo)}
          </span>
        )}
        {bingoRow !== null && (
          <span className="text-[0.9em] font-black uppercase px-1.5 rounded bg-amber-400 text-amber-950 border border-amber-200">
            Bingo #{bingoRow}
            {ballText(balls?.bingo)}
          </span>
        )}
      </div>

      {/* Ganadores */}
      <div className="flex items-center gap-1 flex-wrap flex-1 justify-center min-w-0">
        {winners.length === 0 ? (
          <span className="text-[0.9em] text-amber-200/80 italic">Sin ganadores en fila</span>
        ) : (
          winners.map((w) => (
            <span
              key={w.key}
              className="inline-flex items-center gap-1 px-1.5 rounded bg-white/10 border border-white/20 text-[0.9em] font-black whitespace-nowrap"
              title={`${w.name.toUpperCase()} (${w.types.join('+')}): +${money(w.total)}`}
            >
              <span className="w-[0.7em] h-[0.7em] rounded-full border border-white/70 flex-shrink-0" style={{ backgroundColor: w.color }} />
              <span className="text-white truncate max-w-[11em]">{w.name.toUpperCase()}</span>
              <span className="text-amber-300 font-mono">+{money(w.total)}</span>
            </span>
          ))
        )}
      </div>

      {/* Total y cerrar */}
      <div className="flex items-center gap-1.5 flex-shrink-0 ml-auto">
        <span className="px-1.5 rounded bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 font-black text-[0.9em] font-mono whitespace-nowrap">
          Total: {money(grandTotal)}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-0.5 rounded bg-white/10 hover:bg-white/25 text-white/80 hover:text-white transition-colors cursor-pointer"
          title="Ocultar barra de premios"
        >
          <X className="w-[1.2em] h-[1.2em]" />
        </button>
      </div>
    </div>
  );
};
