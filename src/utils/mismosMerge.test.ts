/**
 * "Mismos": cuando a un jugador le faltan casillas y hay que abrir columnas nuevas,
 * se abre UNA sola columna con el valor total (ej. una X3) en vez de varias X1.
 */
import { describe, expect, mock, test } from 'bun:test';

// El motor de "Mismos" no usa la nube, pero sus archivos vecinos sí: se simula para la prueba
mock.module('../firebase', () => ({ db: {}, auth: {}, default: {} }));
mock.module('firebase/firestore', () => {
  const noop = () => ({});
  return {
    doc: noop,
    setDoc: async () => undefined,
    getDoc: async () => ({ exists: () => false, data: () => undefined }),
    serverTimestamp: () => null,
    deleteDoc: async () => undefined,
    collection: noop,
    getDocs: async () => ({ docs: [], empty: true }),
    onSnapshot: () => () => undefined,
    updateDoc: async () => undefined,
    query: noop,
    where: noop,
    orderBy: noop,
    limit: noop,
    startAfter: noop,
    documentId: noop,
    Timestamp: { fromMillis: (ms: number) => ({ toMillis: () => ms }) },
    writeBatch: () => ({ set: noop, delete: noop, commit: async () => undefined }),
    getCountFromServer: async () => ({ data: () => ({ count: 0 }) }),
  };
});

const ROWS = 15;
const emptyCells = () => Array.from({ length: ROWS }, (_, i) => ({ rowNumber: i + 1 }));
const col = (id: string, multiplier: number, owned: Record<number, string> = {}) => ({
  id,
  colNumber: 1,
  title: 'X' + multiplier,
  multiplier,
  hasRedDividerRight: false,
  cells: emptyCells().map((c) =>
    owned[c.rowNumber] ? { ...c, playerId: owned[c.rowNumber], playerName: owned[c.rowNumber], color: '#ff0000' } : c
  ),
});
const sheet = (columns: unknown[]) => ({ totalRows: ROWS, columns, players: [] }) as never;

describe('Mismos: juntar lo que falta en una sola columna', () => {
  test('le falta el 7 X3 y no hay espacio: abre UNA columna X3 (no tres X1)', async () => {
    const { executeMismosReconstruction } = await import('./mismosEngine');
    const previous = sheet([col('a', 1, { 7: 'ANA' }), col('b', 1, { 7: 'ANA' }), col('c', 1, { 7: 'ANA' })]);
    // Partida actual: una sola columna X1 y el 7 ya está ocupado por otro jugador
    const current = sheet([col('x', 1, { 7: 'LUIS' })]);
    const r = executeMismosReconstruction({ currentSheet: current, previousSheet: previous });
    expect(r.newColumnsCreated).toBe(1);
    const nueva = r.updatedColumns[1];
    expect(nueva.multiplier).toBe(3);
    expect(nueva.cells[6].playerName).toBe('ANA');
    // No se tocó la casilla del otro jugador
    expect(r.updatedColumns[0].cells[6].playerName).toBe('LUIS');
  });

  test('usa primero las columnas que ya existen y solo junta lo que sobra', async () => {
    const { executeMismosReconstruction } = await import('./mismosEngine');
    const previous = sheet([col('a', 1, { 7: 'ANA' }), col('b', 1, { 7: 'ANA' }), col('c', 1, { 7: 'ANA' })]);
    const current = sheet([col('x', 1)]); // una X1 libre en el 7
    const r = executeMismosReconstruction({ currentSheet: current, previousSheet: previous });
    expect(r.updatedColumns[0].cells[6].playerName).toBe('ANA');
    expect(r.newColumnsCreated).toBe(1);
    expect(r.updatedColumns[1].multiplier).toBe(2); // las otras dos X1 se juntan en una X2
  });

  test('respeta el multiplicador máximo (planilla 90: QUINTA = 5)', async () => {
    const { executeMismosReconstruction } = await import('./mismosEngine');
    const prevCols = Array.from({ length: 7 }, (_, i) => col('p' + i, 1, { 3: 'ANA' }));
    const r = executeMismosReconstruction({ currentSheet: sheet([]), previousSheet: sheet(prevCols), maxMultiplier: 5 });
    expect(r.updatedColumns.map((c) => c.multiplier)).toEqual([5, 2]);
  });
});
