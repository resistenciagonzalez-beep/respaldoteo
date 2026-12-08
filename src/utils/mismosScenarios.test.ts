/**
 * "Mismos" en situaciones reales de las dos planillas (75 con 15 filas y 90 con 30 filas).
 */
import { describe, expect, mock, test } from 'bun:test';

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

const makeCol = (rows: number, id: string, multiplier: number, owned: Record<number, string> = {}) => ({
  id,
  colNumber: 1,
  title: 'X' + multiplier,
  multiplier,
  hasRedDividerRight: false,
  cells: Array.from({ length: rows }, (_, i) => i + 1).map((r) =>
    owned[r] ? { rowNumber: r, playerId: owned[r], playerName: owned[r], color: '#ff0000' } : { rowNumber: r }
  ),
});
const makeSheet = (rows: number, columns: unknown[], players: string[] = []) =>
  ({ totalRows: rows, columns, players: players.map((n) => ({ id: n, name: n, color: '#ff0000' })) }) as never;

const cellsOf = (cols: any[], name: string) =>
  cols.flatMap((c: any) => c.cells.filter((x: any) => x.playerName === name).map((x: any) => `${c.multiplier}:${x.rowNumber}`)).sort();

describe('Mismos en la planilla 90 (30 filas)', () => {
  test('copia las mismas casillas, incluidas las filas altas (25)', async () => {
    const { executeMismosReconstruction } = await import('./mismosEngine');
    const prev = makeSheet(30, [makeCol(30, 'a', 1, { 5: 'ANA', 25: 'ANA' }), makeCol(30, 'b', 2, { 25: 'LUIS' })], ['ANA', 'LUIS']);
    const cur = makeSheet(30, [makeCol(30, 'a', 1), makeCol(30, 'b', 2)], ['ANA', 'LUIS']);
    const r = executeMismosReconstruction({ currentSheet: cur, previousSheet: prev, maxMultiplier: 5 });
    expect(r.success).toBe(true);
    expect(cellsOf(r.updatedColumns, 'ANA')).toEqual(['1:25', '1:5']);
    expect(cellsOf(r.updatedColumns, 'LUIS')).toEqual(['2:25']);
    expect(r.newColumnsCreated).toBe(0);
  });

  test('si la fila está ocupada abre una columna nueva de 30 filas', async () => {
    const { executeMismosReconstruction } = await import('./mismosEngine');
    const prev = makeSheet(30, [makeCol(30, 'a', 1, { 28: 'ANA' })], ['ANA']);
    const cur = makeSheet(30, [makeCol(30, 'a', 1, { 28: 'PEDRO' })], ['ANA', 'PEDRO']);
    const r = executeMismosReconstruction({ currentSheet: cur, previousSheet: prev, maxMultiplier: 5 });
    expect(r.newColumnsCreated).toBe(1);
    const nueva: any = r.updatedColumns[1];
    expect(nueva.cells.length).toBe(30);
    expect(nueva.cells[27].playerName).toBe('ANA');
    expect(r.updatedColumns[0].cells[27].playerName).toBe('PEDRO');
  });

  test('Mismos de un solo jugador no toca a los demás', async () => {
    const { executeMismosReconstruction } = await import('./mismosEngine');
    const prev = makeSheet(30, [makeCol(30, 'a', 1, { 3: 'ANA', 4: 'LUIS' })], ['ANA', 'LUIS']);
    const cur = makeSheet(30, [makeCol(30, 'a', 1)], ['ANA', 'LUIS']);
    const r = executeMismosReconstruction({ currentSheet: cur, previousSheet: prev, targetPlayerIdOrName: 'ANA', maxMultiplier: 5 });
    expect(cellsOf(r.updatedColumns, 'ANA')).toEqual(['1:3']);
    expect(cellsOf(r.updatedColumns, 'LUIS')).toEqual([]);
  });

  test('no duplica si se presiona dos veces', async () => {
    const { executeMismosReconstruction } = await import('./mismosEngine');
    const prev = makeSheet(30, [makeCol(30, 'a', 1, { 3: 'ANA' }), makeCol(30, 'b', 1, { 3: 'ANA' })], ['ANA']);
    const cur = makeSheet(30, [makeCol(30, 'a', 1), makeCol(30, 'b', 1)], ['ANA']);
    const r1 = executeMismosReconstruction({ currentSheet: cur, previousSheet: prev, maxMultiplier: 5 });
    const after = makeSheet(30, r1.updatedColumns, ['ANA']);
    const r2 = executeMismosReconstruction({ currentSheet: after, previousSheet: prev, maxMultiplier: 5 });
    expect(cellsOf(r2.updatedColumns, 'ANA')).toEqual(['1:3', '1:3']);
    expect(r2.newColumnsCreated).toBe(0);
  });
});

describe('Mismos en la planilla 75 (15 filas)', () => {
  test('copia las casillas y respeta el valor X2', async () => {
    const { executeMismosReconstruction } = await import('./mismosEngine');
    const prev = makeSheet(15, [makeCol(15, 'a', 1, { 2: 'ANA' }), makeCol(15, 'b', 2, { 9: 'ANA' })], ['ANA']);
    const cur = makeSheet(15, [makeCol(15, 'a', 1), makeCol(15, 'b', 2)], ['ANA']);
    const r = executeMismosReconstruction({ currentSheet: cur, previousSheet: prev });
    expect(cellsOf(r.updatedColumns, 'ANA')).toEqual(['1:2', '2:9']);
  });

  test('si falta espacio para un X2 abre una sola columna X2', async () => {
    const { executeMismosReconstruction } = await import('./mismosEngine');
    const prev = makeSheet(15, [makeCol(15, 'b', 2, { 9: 'ANA' })], ['ANA']);
    const cur = makeSheet(15, [makeCol(15, 'b', 2, { 9: 'LUIS' })], ['ANA', 'LUIS']);
    const r = executeMismosReconstruction({ currentSheet: cur, previousSheet: prev });
    expect(r.newColumnsCreated).toBe(1);
    expect((r.updatedColumns[1] as any).multiplier).toBe(2);
    expect((r.updatedColumns[1] as any).cells[8].playerName).toBe('ANA');
  });
});
