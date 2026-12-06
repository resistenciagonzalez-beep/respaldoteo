import { describe, expect, test } from 'bun:test';
import { createDefaultPlanilla90, clearPlanilla90Cells, togglePlanilla90Mark, clearPlanilla90Marks } from './planilla90Rules';
describe('marcas que pasan a la siguiente partida', () => {
  test('se conservan y no arman la secuencia nueva', () => {
    let s: any = { ...createDefaultPlanilla90(), amboEnabled: true, pfEnabled: true };
    for (const n of [1, 31, 61]) s = togglePlanilla90Mark(s, n); // bingo fila 1 en partida 1
    const slot1 = s.activeSeqSlot;
    expect(s.customSeqEntries[slot1].bingo).toBe(1);
    s = { ...clearPlanilla90Cells(s, true), activeSeqSlot: undefined };
    expect(s.markedNumbers).toEqual([1, 31, 61]);
    s = togglePlanilla90Mark(s, 2); // partida 2: P.F fila 2
    const slot2 = s.activeSeqSlot;
    expect(slot2).not.toBe(slot1);
    expect(s.customSeqEntries[slot2]).toEqual({ pf: 2 });
    expect(s.customSeqEntries[slot1].bingo).toBe(1);
    s = togglePlanilla90Mark(s, 31); // quitar una marca vieja no toca la secuencia nueva
    expect(s.marksCarriedCount).toBe(2);
    expect(s.customSeqEntries[slot2]).toEqual({ pf: 2 });
    s = clearPlanilla90Marks(s);
    expect(s.markedNumbers).toEqual([]);
  });
});
