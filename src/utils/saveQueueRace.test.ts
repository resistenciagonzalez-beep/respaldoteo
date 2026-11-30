/**
 * Cola de guardado: si la MISMA partida se vuelve a guardar mientras su subida anterior
 * todavía está en curso (por ejemplo "Guardar" y enseguida "Nueva"), la versión nueva
 * nunca se pierde: termina subida a la nube.
 */
import { describe, expect, mock, test } from 'bun:test';

// --- Nube simulada -------------------------------------------------------------------
const cloud = new Map<string, Record<string, unknown>>();
const hold: { release: (() => void) | null } = { release: null };
let holdArmed = false;
let writes = 0;

mock.module('../firebase', () => ({ db: {}, auth: {}, default: {} }));
mock.module('firebase/firestore', () => {
  const noop = () => ({});
  return {
    doc: (_db: unknown, _col: string, id: string) => ({ id }),
    setDoc: (ref: { id: string }, data: Record<string, unknown>) => {
      writes++;
      const commit = () => cloud.set(ref.id, JSON.parse(JSON.stringify(data)));
      if (holdArmed) {
        holdArmed = false;
        // La primera subida queda "en el aire" hasta que el test la suelta
        return new Promise((resolve) => {
          hold.release = () => {
            commit();
            resolve(undefined);
          };
        });
      }
      commit();
      return Promise.resolve();
    },
    getDoc: async (ref: { id: string }) => {
      const data = cloud.get(ref.id);
      return { id: ref.id, exists: () => Boolean(data), data: () => data };
    },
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

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

describe('Cola de guardado', () => {
  test('volver a guardar la misma partida durante la subida no pierde la versión nueva', async () => {
    try {
      Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });
    } catch {
      // ignore
    }
    const storage = await import('./savedGamesStorage');
    storage.setStorageSessionContext({ uid: 'op1', isAdmin: false, name: 'Ana' });
    await tick(20);

    const base = {
      round: 3,
      mode: '75',
      operatorName: 'Ana',
      operatorUid: 'op1',
      ownerUid: 'op1',
      dailyDate: '2026-11-30',
      timestamp: '20:00:00',
      ballNumber: 10,
    } as const;

    // 1) "Guardar": la subida se queda en curso
    holdArmed = true;
    const first = await storage.saveGameUnified({ ...base, winningPlayerName: 'VIEJO' } as never);
    const id = first.game.id!;
    expect(first.verified).toBe(false);

    // 2) "Nueva" vuelve a guardar la MISMA partida con datos finales mientras la primera sigue subiendo
    await storage.saveGameUnified({ ...base, id, ballNumber: 22, winningPlayerName: 'NUEVO' } as never);

    // 3) Termina la primera subida (la vieja)
    if (hold.release) hold.release();
    for (let i = 0; i < 40 && storage.getSyncStatusState().queueItems.length > 0; i++) {
      await tick(100);
    }

    // La nube termina con la versión NUEVA y no queda nada pendiente
    expect(cloud.get(id)?.winningPlayerName).toBe('NUEVO');
    expect(cloud.get(id)?.ballNumber).toBe(22);
    expect(storage.getSyncStatusState().queueItems.length).toBe(0);
    expect(writes).toBeGreaterThanOrEqual(2);
  }, 15000);
});
