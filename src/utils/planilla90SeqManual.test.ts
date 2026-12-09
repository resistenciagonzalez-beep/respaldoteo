import { describe, expect, test } from 'bun:test';
import { createDefaultPlanilla90, togglePlanilla90Mark, setPlanilla90SeqEntry } from './planilla90Rules';

const base = () => ({ ...createDefaultPlanilla90(), amboEnabled: true, pfEnabled: true }) as any;

describe('secuencia del 90: automática y también a mano', () => {
  test('corregir a mano una partida anterior no cambia la partida en curso', () => {
    let s = base();
    s = setPlanilla90SeqEntry(s, 1, 'bingo', 5); // partida 1 anotada a mano
    s = { ...s, activeSeqSlot: undefined };
    s = togglePlanilla90Mark(s, 2); // partida 2: P.F fila 2 (automático)
    expect(s.activeSeqSlot).toBe(2);
    s = setPlanilla90SeqEntry(s, 1, 'bingo', 7); // corrige la partida 1
    expect(s.activeSeqSlot).toBe(2);
    s = togglePlanilla90Mark(s, 32); // sigue la partida 2
    expect(s.customSeqEntries[1]).toEqual({ bingo: 7 });
    expect(s.customSeqEntries[2].pf).toBe(2);
    expect(s.customSeqEntries[2].ambo).toBe(2);
  });

  test('un número escrito a mano en la partida en curso no lo borra ni lo cambia el automático', () => {
    let s = base();
    s = togglePlanilla90Mark(s, 3); // P.F fila 3
    s = setPlanilla90SeqEntry(s, s.activeSeqSlot, 'bingo', 11); // bingo a mano
    s = togglePlanilla90Mark(s, 33); // ambo fila 3
    expect(s.customSeqEntries[1]).toEqual({ pf: 3, ambo: 3, bingo: 11 });
    s = togglePlanilla90Mark(s, 33); // quitar la marca: el ambo automático se va, el bingo a mano se queda
    expect(s.customSeqEntries[1]).toEqual({ pf: 3, bingo: 11 });
  });

  test('si la operadora cambia a mano un valor automático, ya no lo pisa el automático', () => {
    let s = base();
    s = togglePlanilla90Mark(s, 4); // P.F fila 4
    s = setPlanilla90SeqEntry(s, 1, 'pf', 9); // lo corrige a 9
    s = togglePlanilla90Mark(s, 34); // ambo fila 4
    expect(s.customSeqEntries[1].pf).toBe(9);
    expect(s.customSeqEntries[1].ambo).toBe(4);
  });

  test('empezar la partida nueva escribiendo a mano la vuelve la partida en curso', () => {
    let s = base();
    s = setPlanilla90SeqEntry(s, 1, 'pf', 6);
    expect(s.activeSeqSlot).toBe(1);
    s = togglePlanilla90Mark(s, 7);
    expect(s.customSeqEntries[1].pf).toBe(6);
  });

  test('borrar a mano un valor lo quita', () => {
    let s = base();
    s = setPlanilla90SeqEntry(s, 5, 'bingo', 12);
    s = setPlanilla90SeqEntry(s, 5, 'bingo', undefined);
    expect(s.customSeqEntries[5]).toBeUndefined();
  });
});
