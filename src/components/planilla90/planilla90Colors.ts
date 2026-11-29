/**
 * Colores propios de la Planilla 90 (no cambian la paleta de la Planilla 75).
 * - El amarillo queda reservado para las casillas ya pagadas, así que se quita de las paletas.
 */
import { VIBRANT_PLAYER_COLORS } from '../../utils/playerColors';

/** Fondo de las casillas de un jugador que ya pagó. */
export const PAID_CELL_BG = '#fde047';

const YELLOW_HEXES = new Set(['#f5f630', '#ecb901']);

/** Paleta de fondos para jugadores de la Planilla 90 (sin amarillos). */
export const PLANILLA90_PLAYER_COLORS = VIBRANT_PLAYER_COLORS.filter((c) => !YELLOW_HEXES.has(c.hex.toLowerCase()));

function luminance(hex?: string): number | null {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/**
 * Letra de una casilla pagada (fondo amarillo): el nombre se pinta con el color del jugador
 * para que se siga reconociendo; si ese color es muy claro, con su color de letra o negro.
 */
export function getPaidCellTextColor(playerColor?: string, textColor?: string): string {
  const bg = luminance(playerColor);
  if (bg !== null && bg < 0.6) return playerColor as string;
  const tx = luminance(textColor);
  if (tx !== null && tx < 0.6) return textColor as string;
  return '#000000';
}
